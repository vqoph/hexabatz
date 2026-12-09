import Foundation

extension EditorStore {
    /// Subscribe to the document SSE stream after the editor is open (online).
    /// Soft-fails when the stream is unavailable — open-document pull remains the safety net.
    func startEventsSubscription(documentId: String) {
        stopEventsSubscription()
        // Inbound pull while the editor is open (keyboard open *or* closed). The editing
        // upload cycle alone is not enough — it stops on blur.
        sync.setOpenDocumentPullEnabled(true)
        eventsTask = Task { [weak self] in
            await self?.runEventsLoop(documentId: documentId)
        }
    }

    func stopEventsSubscription() {
        eventsTask?.cancel()
        eventsTask = nil
        sync.setOpenDocumentPullEnabled(false)
    }

    // MARK: - Loop

    private func runEventsLoop(documentId: String) async {
        while !Task.isCancelled {
            guard self.documentId == documentId else { return }
            guard NetworkReachability.shared.isSatisfied,
                  let accessToken = KeychainStore.accessToken, !accessToken.isEmpty
            else {
                EditorPerformanceLog.info("events.waitReady documentId=\(documentId)")
                try? await Task.sleep(nanoseconds: eventsReconnectDelayNanoseconds)
                continue
            }
            do {
                let stream = DocumentEventsClient.events(
                    apiBaseURL: APIConfig.baseURL,
                    documentId: documentId,
                    accessToken: accessToken
                )
                for try await item in stream {
                    guard !Task.isCancelled else { return }
                    guard self.documentId == documentId else { return }
                    switch item {
                    case .connected:
                        await resyncAfterConnect()
                    case let .event(event):
                        await applyDocumentEvent(event)
                    }
                }
            } catch is CancellationError {
                return
            } catch {
                EditorPerformanceLog.info(
                    "events.loopError documentId=\(documentId) error=\(error.localizedDescription)"
                )
            }
            guard !Task.isCancelled else { return }
            try? await Task.sleep(nanoseconds: eventsReconnectDelayNanoseconds)
        }
    }

    /// Events missed while disconnected are not replayed: refetch the document (gated like
    /// `applyPulledRemoteDocumentIfSafe`) and re-check the lease unless this client holds it.
    private func resyncAfterConnect() async {
        await rehydrateFromServer()
        guard !holdsLock else { return }
        await retryAcquireLock()
    }

    // MARK: - Apply

    func applyDocumentEvent(_ event: DocumentEvent) async {
        guard let documentId else { return }
        let decision = DocumentEventReducer.effect(
            for: event,
            documentId: documentId,
            currentUserId: currentUserId,
            localClientId: SyncClientId.current,
            localRevision: revision,
            isReadOnly: isReadOnly,
            holdsLock: holdsLock,
            hasUnsavedChanges: hasUnsavedChanges
        )
        EditorPerformanceLog.info(
            "events.apply type=\(event.event.rawValue) decision=\(decision) localRev=\(revision) holdsLock=\(holdsLock) readOnly=\(isReadOnly) dirty=\(hasUnsavedChanges)"
        )
        switch decision {
        case .ignore:
            return
        case let .markLockedByOther(held):
            holdsLock = false
            lockedByOther = held
            stopRenewLoop()
        case .markUnlockedAndRetryAcquire:
            holdsLock = false
            lockedByOther = nil
            stopRenewLoop()
            await retryAcquireLock()
        case .rehydrateFromServer:
            await rehydrateFromServer()
        }
    }

    /// Fetch + apply peer body when an event says the server revision is ahead.
    /// Re-checks dirty-holder policy after GET (state may have changed mid-flight).
    private func rehydrateFromServer() async {
        guard let documentId else { return }
        do {
            let loaded = try await DocumentsAPI.get(id: documentId)
            try await sync.cacheFromServer(loaded)
            await applyPulledRemoteDocumentIfSafe(loaded)
        } catch {
            EditorPerformanceLog.info(
                "events.rehydrateFailed documentId=\(documentId) error=\(error.localizedDescription)"
            )
        }
    }

    /// Apply a remote document already fetched into the local cache (SSE event or pullIncremental).
    /// Server wins for read-only / non-holders; dirty lock holders keep local (If-Match).
    func applyPulledRemoteDocumentIfSafe(_ loaded: Document) async {
        guard documentId == loaded.id else { return }
        guard loaded.revision > revision else {
            EditorPerformanceLog.info(
                "events.applySkip staleOrEqual remoteRev=\(loaded.revision) localRev=\(revision)"
            )
            return
        }
        if !isReadOnly, holdsLock, hasUnsavedChanges {
            EditorPerformanceLog.info(
                "events.applySkip dirtyHolder remoteRev=\(loaded.revision) localRev=\(revision)"
            )
            return
        }
        EditorPerformanceLog.info(
            "events.applyBody remoteRev=\(loaded.revision) localRev=\(revision) chars=\((loaded.body ?? "").count)"
        )
        applyResolvedServerDocument(loaded)
        await loadCodexForOpenDocument()
    }
}

import Foundation

extension EditorStore {
    /// Retry acquire after being blocked (or after lease expiry).
    func retryAcquireLock() async {
        guard let documentId else { return }
        await acquireOrMarkLocked(documentId: documentId)
    }

    /// Force-steal the edit lease from whoever holds it.
    func takeControl() async {
        guard let documentId else { return }
        guard NetworkReachability.shared.isSatisfied else { return }
        do {
            _ = try await DocumentsAPI.takeOverLock(id: documentId)
            holdsLock = true
            lockedByOther = nil
            startRenewLoop(documentId: documentId)
        } catch {
            // Leave read-only state; caller can retry.
        }
    }

    // MARK: - Lock

    func acquireOrMarkLocked(documentId: String) async {
        guard NetworkReachability.shared.isSatisfied else {
            // Offline: allow local edits; upload will require lock when back online.
            holdsLock = false
            lockedByOther = nil
            return
        }
        do {
            let info = try await DocumentsAPI.acquireLock(id: documentId)
            holdsLock = info.heldByMe
            lockedByOther = nil
            startRenewLoop(documentId: documentId)
        } catch let error as APIError where error.isLocked {
            holdsLock = false
            lockedByOther = error.lockHeld
            stopRenewLoop()
        } catch {
            // Soft-fail: stay editable locally; sync may hit 423 later.
            holdsLock = false
            lockedByOther = nil
        }
    }

    func startRenewLoop(documentId: String) {
        stopRenewLoop()
        let interval = lockRenewIntervalNanoseconds
        renewTask = Task { [weak self] in
            while !Task.isCancelled {
                try? await Task.sleep(nanoseconds: interval)
                guard !Task.isCancelled else { return }
                guard let self, self.documentId == documentId, self.holdsLock else { return }
                do {
                    _ = try await DocumentsAPI.renewLock(id: documentId)
                } catch let error as APIError where error.isLocked {
                    self.holdsLock = false
                    self.lockedByOther = error.lockHeld
                    self.stopRenewLoop()
                    return
                } catch {
                    // Transient renew failure — try again next tick.
                }
            }
        }
    }

    func stopRenewLoop() {
        renewTask?.cancel()
        renewTask = nil
    }

    func releaseLockIfHeld() async {
        stopRenewLoop()
        guard holdsLock, let documentId else {
            holdsLock = false
            return
        }
        holdsLock = false
        try? await DocumentsAPI.releaseLock(id: documentId)
    }
}

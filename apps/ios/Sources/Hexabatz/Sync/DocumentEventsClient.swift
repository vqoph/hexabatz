import Foundation

/// SSE subscriber for a single document (`GET /api/documents/:id/events`, Bearer access token).
enum DocumentEventsClient {
    enum StreamItem: Equatable, Sendable {
        /// Emitted once per successful (re)connection, before any event.
        case connected
        case event(DocumentEvent)
    }

    enum ClientError: Error, LocalizedError {
        case badStatus(Int)

        var errorDescription: String? {
            switch self {
            case let .badStatus(code):
                "Events stream returned HTTP \(code)"
            }
        }
    }

    /// Long-lived SSE session — never reuse `APIClient`'s short REST timeouts.
    private static let sseSession: URLSession = {
        let config = URLSessionConfiguration.default
        config.timeoutIntervalForRequest = 3600
        config.timeoutIntervalForResource = 60 * 60 * 24
        config.waitsForConnectivity = true
        config.requestCachePolicy = .reloadIgnoringLocalCacheData
        config.urlCache = nil
        config.httpAdditionalHeaders = [
            "Accept": "text/event-stream",
            "Cache-Control": "no-cache",
        ]
        return URLSession(configuration: config)
    }()

    /// Streams `.connected` then decoded document events until the connection ends or the task is cancelled.
    static func events(
        apiBaseURL: URL,
        documentId: String,
        accessToken: String,
        session: URLSession? = nil
    ) -> AsyncThrowingStream<StreamItem, Error> {
        let session = session ?? sseSession
        return AsyncThrowingStream { continuation in
            let task = Task {
                do {
                    let request = makeRequest(
                        apiBaseURL: apiBaseURL,
                        documentId: documentId,
                        accessToken: accessToken
                    )
                    EditorPerformanceLog.info(
                        "events.connect url=\(request.url?.absoluteString ?? "nil")"
                    )
                    let (bytes, response) = try await session.bytes(for: request)
                    guard let http = response as? HTTPURLResponse else {
                        throw ClientError.badStatus(-1)
                    }
                    guard (200 ..< 300).contains(http.statusCode) else {
                        throw ClientError.badStatus(http.statusCode)
                    }
                    EditorPerformanceLog.info(
                        "events.connected status=\(http.statusCode) documentId=\(documentId)"
                    )
                    continuation.yield(.connected)

                    let decoder = JSONCoding.makeDecoder()
                    var frameBuffer = ""
                    for try await line in bytes.lines {
                        try Task.checkCancellation()
                        let payloads = DocumentEventsSSEParser.push(line: line, buffer: &frameBuffer)
                        for payload in payloads {
                            guard let data = payload.data(using: .utf8) else { continue }
                            do {
                                let event = try decoder.decode(DocumentEvent.self, from: data)
                                EditorPerformanceLog.info(
                                    "events.event type=\(event.event.rawValue) id=\(event.id) rev=\(event.revision.map(String.init) ?? "nil") actorClient=\(event.actorClientId ?? "nil")"
                                )
                                continuation.yield(.event(event))
                            } catch {
                                EditorPerformanceLog.info(
                                    "events.decodeSkip error=\(error.localizedDescription)"
                                )
                            }
                        }
                    }
                    EditorPerformanceLog.info("events.streamEnded documentId=\(documentId)")
                    continuation.finish()
                } catch is CancellationError {
                    continuation.finish()
                } catch {
                    EditorPerformanceLog.info(
                        "events.error \(error.localizedDescription)"
                    )
                    continuation.finish(throwing: error)
                }
            }
            continuation.onTermination = { _ in
                task.cancel()
            }
        }
    }

    static func makeRequest(apiBaseURL: URL, documentId: String, accessToken: String) -> URLRequest {
        var request = URLRequest(
            url: apiBaseURL.appendingPathComponent("api/documents/\(documentId)/events")
        )
        request.httpMethod = "GET"
        request.setValue("text/event-stream", forHTTPHeaderField: "Accept")
        request.setValue("no-cache", forHTTPHeaderField: "Cache-Control")
        request.setValue("Bearer \(accessToken)", forHTTPHeaderField: "Authorization")
        request.cachePolicy = .reloadIgnoringLocalCacheData
        // Gap between SSE chunks / heartbeats — must stay high for long-lived streams.
        request.timeoutInterval = 3600
        return request
    }
}

import Foundation
import Testing
@testable import Hexabatz

@Suite("Document events")
struct DocumentEventsTests {
    @Test("SSE parser yields data frames and ignores comments and ping")
    func sseParser() {
        var buffer = ""
        #expect(DocumentEventsSSEParser.push(line: ": keepalive", buffer: &buffer).isEmpty)
        #expect(DocumentEventsSSEParser.push(line: #"data: {"event":"updated","id":"d"}"#, buffer: &buffer).isEmpty)
        let payloads = DocumentEventsSSEParser.push(line: "", buffer: &buffer)
        #expect(payloads == [#"{"event":"updated","id":"d"}"#])
        #expect(buffer.isEmpty)

        #expect(DocumentEventsSSEParser.push(line: "event: ping", buffer: &buffer).isEmpty)
        #expect(DocumentEventsSSEParser.push(line: "data: {}", buffer: &buffer).isEmpty)
        #expect(DocumentEventsSSEParser.push(line: "", buffer: &buffer).isEmpty)
        #expect(buffer.isEmpty)
    }

    @Test("Events request targets the document events route with Bearer and Accept headers")
    func makeRequest() {
        let request = DocumentEventsClient.makeRequest(
            apiBaseURL: URL(string: "http://localhost:3001")!,
            documentId: "abc",
            accessToken: "access-jwt"
        )
        #expect(request.httpMethod == "GET")
        #expect(request.url?.absoluteString == "http://localhost:3001/api/documents/abc/events")
        #expect(request.url?.query == nil)
        #expect(request.value(forHTTPHeaderField: "Authorization") == "Bearer access-jwt")
        #expect(request.value(forHTTPHeaderField: "Accept") == "text/event-stream")
    }

    @Test("Reducer ignores self echoes via actorClientId")
    func ignoreSelf() {
        let event = DocumentEvent(
            event: .updated,
            id: "doc-1",
            title: nil,
            revision: 5,
            actorUserId: "me",
            actorClientId: "this-device"
        )
        #expect(
            DocumentEventReducer.effect(
                for: event,
                documentId: "doc-1",
                currentUserId: "me",
                localClientId: "this-device",
                localRevision: 4,
                isReadOnly: false
            ) == .ignore
        )
    }

    @Test("Reducer rehydrates on newer revision and ignores stale ones")
    func rehydrateOnNewerRevision() {
        let event = DocumentEvent(
            event: .updated,
            id: "doc-1",
            title: nil,
            revision: 5,
            actorUserId: "other",
            actorClientId: "client-other"
        )
        #expect(
            DocumentEventReducer.effect(
                for: event,
                documentId: "doc-1",
                currentUserId: "me",
                localClientId: "this-device",
                localRevision: 4,
                isReadOnly: true
            ) == .rehydrateFromServer
        )
        #expect(
            DocumentEventReducer.effect(
                for: event,
                documentId: "doc-1",
                currentUserId: "me",
                localClientId: "this-device",
                localRevision: 5,
                isReadOnly: true
            ) == .ignore
        )
    }

    @Test("Reducer maps lock.changed to read-only or retry acquire")
    func lockChanged() {
        let held = DocumentEvent(
            event: .lockChanged,
            id: "doc-1",
            title: nil,
            revision: 2,
            actorUserId: "other",
            actorClientId: "client-other",
            lockedBy: "other",
            lockedAt: "2026-01-01T00:00:00.000Z",
            lockExpiresAt: "2026-01-01T00:01:30.000Z"
        )
        let heldEffect = DocumentEventReducer.effect(
            for: held,
            documentId: "doc-1",
            currentUserId: "me",
            localClientId: "this-device",
            localRevision: 2,
            isReadOnly: false
        )
        guard case let .markLockedByOther(info) = heldEffect else {
            Issue.record("expected markLockedByOther, got \(heldEffect)")
            return
        }
        #expect(info.lockedBy == "other")

        var released = held
        released.lockedBy = nil
        released.lockedAt = nil
        released.lockExpiresAt = nil
        #expect(
            DocumentEventReducer.effect(
                for: released,
                documentId: "doc-1",
                currentUserId: "me",
                localClientId: "this-device",
                localRevision: 2,
                isReadOnly: true
            ) == .markUnlockedAndRetryAcquire
        )
    }
}

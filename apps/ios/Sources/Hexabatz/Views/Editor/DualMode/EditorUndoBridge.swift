import SwiftUI
import UIKit

/// Tracks `UITextView.undoManager` availability for toolbar Undo / Redo.
@Observable
@MainActor
final class EditorUndoBridge {
    private(set) var canUndo = false
    private(set) var canRedo = false

    private weak var textView: UITextView?
    private var observerTokens: [NSObjectProtocol] = []

    func attach(_ textView: UITextView) {
        detach()
        self.textView = textView
        guard let undoManager = textView.undoManager else {
            refresh()
            return
        }
        let names: [Notification.Name] = [
            .NSUndoManagerDidCloseUndoGroup,
            .NSUndoManagerDidUndoChange,
            .NSUndoManagerDidRedoChange,
            .NSUndoManagerCheckpoint,
        ]
        for name in names {
            let token = NotificationCenter.default.addObserver(
                forName: name,
                object: undoManager,
                queue: .main
            ) { [weak self] _ in
                Task { @MainActor in
                    self?.refresh()
                }
            }
            observerTokens.append(token)
        }
        refresh()
    }

    func detach() {
        for token in observerTokens {
            NotificationCenter.default.removeObserver(token)
        }
        observerTokens.removeAll()
        textView = nil
        // Only mutate when needed — `@Observable` notifies on every assignment.
        if canUndo { canUndo = false }
        if canRedo { canRedo = false }
    }

    func refresh() {
        let nextUndo = textView?.undoManager?.canUndo ?? false
        let nextRedo = textView?.undoManager?.canRedo ?? false
        // Avoid Observation invalidation when availability is unchanged (Checkpoint fires often).
        if canUndo != nextUndo { canUndo = nextUndo }
        if canRedo != nextRedo { canRedo = nextRedo }
    }

    func removeAllActions() {
        textView?.undoManager?.removeAllActions()
        refresh()
    }

    func undo() {
        guard let undoManager = textView?.undoManager, undoManager.canUndo else { return }
        undoManager.undo()
        refresh()
    }

    func redo() {
        guard let undoManager = textView?.undoManager, undoManager.canRedo else { return }
        undoManager.redo()
        refresh()
    }
}

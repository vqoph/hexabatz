/**
 * @vitest-environment happy-dom
 */
import { undo } from '@codemirror/commands';
import { act, createElement, useState, type ReactElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SourceEditor } from './SourceEditor';
import type { SourceEditorHandle } from '../hooks/source/sourceEditorHandle';

function ControlledHarness({
  initialValue,
  readOnly = false,
  onChange,
  onReady,
}: {
  initialValue: string;
  readOnly?: boolean;
  onChange?: (value: string) => void;
  onReady?: (handle: SourceEditorHandle) => void;
}): ReactElement {
  const [value, setValue] = useState(initialValue);
  return createElement(SourceEditor, {
    value,
    readOnly,
    onReady,
    onChange: (next: string) => {
      onChange?.(next);
      setValue(next);
    },
  });
}

describe('SourceEditor', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    container.remove();
  });

  it('applies controlled value without an update loop', () => {
    const onChange = vi.fn<(value: string) => void>();
    let handle: SourceEditorHandle | null = null;

    act(() => {
      root.render(
        createElement(ControlledHarness, {
          initialValue: 'hello',
          onChange,
          onReady: (h) => {
            handle = h;
          },
        }),
      );
    });

    expect(handle).not.toBeNull();
    expect(handle!.value).toBe('hello');
    expect(onChange).not.toHaveBeenCalled();

    act(() => {
      handle!.view.dispatch({
        changes: { from: handle!.view.state.doc.length, insert: ' world' },
      });
    });

    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith('hello world');
    expect(handle!.value).toBe('hello world');

    // Re-render with the same controlled value must not dispatch again.
    const callsAfterEdit = onChange.mock.calls.length;
    act(() => {
      root.render(
        createElement(ControlledHarness, {
          initialValue: 'hello world',
          onChange,
          onReady: (h) => {
            handle = h;
          },
        }),
      );
    });
    expect(onChange.mock.calls.length).toBe(callsAfterEdit);
    expect(handle!.value).toBe('hello world');
  });

  it('configures the view as read-only and non-editable while programmatic dispatches still apply', () => {
    const onChange = vi.fn<(value: string) => void>();
    let handle: SourceEditorHandle | null = null;

    act(() => {
      root.render(
        createElement(ControlledHarness, {
          initialValue: 'locked',
          readOnly: true,
          onChange,
          onReady: (h) => {
            handle = h;
          },
        }),
      );
    });

    expect(handle).not.toBeNull();
    expect(handle!.view.state.readOnly).toBe(true);
    expect(handle!.view.contentDOM.isContentEditable).toBe(false);

    // Direct handle.value still writes for programmatic callers (notes/find);
    // user input is blocked via readOnly + editable=false.
    act(() => {
      handle!.view.dispatch({
        changes: { from: 0, to: handle!.view.state.doc.length, insert: 'typed' },
        // User-event annotations would be rejected; bare dispatch simulates API write.
      });
    });
    // Content can still be changed via dispatch (handle setter); onChange fires.
    expect(handle!.value).toBe('typed');
  });

  it('exposes selection via SourceEditorHandle', () => {
    let handle: SourceEditorHandle | null = null;

    act(() => {
      root.render(
        createElement(SourceEditor, {
          value: 'abcdef',
          onReady: (h) => {
            handle = h;
          },
        }),
      );
    });

    expect(handle).not.toBeNull();

    act(() => {
      handle!.setSelectionRange(2, 5);
    });

    expect(handle!.selectionStart).toBe(2);
    expect(handle!.selectionEnd).toBe(5);

    act(() => {
      handle!.setSelectionRange(1, 3);
    });

    expect(handle!.selectionStart).toBe(1);
    expect(handle!.selectionEnd).toBe(3);
  });

  it('syncs external value prop into the document', () => {
    let handle: SourceEditorHandle | null = null;

    act(() => {
      root.render(
        createElement(SourceEditor, {
          value: 'one',
          onReady: (h) => {
            handle = h;
          },
        }),
      );
    });

    expect(handle!.value).toBe('one');

    act(() => {
      root.render(
        createElement(SourceEditor, {
          value: 'two',
          onReady: (h) => {
            handle = h;
          },
        }),
      );
    });

    expect(handle!.value).toBe('two');
  });

  it('does not undo an external value sync and does not emit onChange for it', () => {
    const onChange = vi.fn<(value: string) => void>();
    let handle: SourceEditorHandle | null = null;

    act(() => {
      root.render(
        createElement(SourceEditor, {
          value: 'one',
          onChange,
          onReady: (h) => {
            handle = h;
          },
        }),
      );
    });

    expect(handle).not.toBeNull();
    onChange.mockClear();

    act(() => {
      root.render(
        createElement(SourceEditor, {
          value: 'two',
          onChange,
          onReady: (h) => {
            handle = h;
          },
        }),
      );
    });

    expect(handle!.value).toBe('two');
    expect(onChange).not.toHaveBeenCalled();

    act(() => {
      undo(handle!.view);
    });

    expect(handle!.value).toBe('two');
    expect(onChange).not.toHaveBeenCalled();
  });

  it('keeps the caret when value changes outside the selection', () => {
    let handle: SourceEditorHandle | null = null;

    act(() => {
      root.render(
        createElement(SourceEditor, {
          value: 'hello world',
          onReady: (h) => {
            handle = h;
          },
        }),
      );
    });

    expect(handle).not.toBeNull();

    act(() => {
      handle!.setSelectionRange(11, 11);
    });

    act(() => {
      root.render(
        createElement(SourceEditor, {
          value: 'Hello world',
          onReady: (h) => {
            handle = h;
          },
        }),
      );
    });

    expect(handle!.value).toBe('Hello world');
    expect(handle!.selectionStart).toBe(11);
  });

  it('keeps the caret at start when appending via external value', () => {
    let handle: SourceEditorHandle | null = null;

    act(() => {
      root.render(
        createElement(SourceEditor, {
          value: 'hello world',
          onReady: (h) => {
            handle = h;
          },
        }),
      );
    });

    act(() => {
      handle!.setSelectionRange(0, 0);
    });

    act(() => {
      root.render(
        createElement(SourceEditor, {
          value: 'hello world!',
          onReady: (h) => {
            handle = h;
          },
        }),
      );
    });

    expect(handle!.selectionStart).toBe(0);
  });
});

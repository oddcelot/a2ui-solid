import {createMemo} from 'solid-js';
import type {JSX} from '@solidjs/web';
import styles from './app.module.css';
import {highlightJson} from './highlight';

/** Joins the class names that are set. */
export const cx = (...names: (string | false | null | undefined)[]): string =>
  names.filter(Boolean).join(' ');

/** A Material Symbols icon. Decorative: label the control that holds it. */
export function Icon(props: {readonly name: string; readonly class?: string | false}) {
  return (
    <span class={cx('material-symbols-outlined', styles.icon, props.class)} aria-hidden="true">
      {props.name}
    </span>
  );
}

/** A labeled on/off switch. */
export function Switch(props: {
  readonly label: string;
  readonly title: string;
  readonly checked: boolean;
  readonly onChange: (checked: boolean) => void;
}) {
  return (
    <label class={styles.switch} title={props.title}>
      <input
        type="checkbox"
        role="switch"
        checked={props.checked}
        onChange={event => props.onChange(event.currentTarget.checked)}
      />
      <span class={styles.switchTrack} aria-hidden="true" />
      <span>{props.label}</span>
    </label>
  );
}

/** Highlighted, read-only JSON. */
export function CodeView(props: {readonly code: string; readonly class?: string}) {
  return <pre class={cx(styles.code, props.class)} innerHTML={highlightJson(props.code)} />;
}

/**
 * An editable JSON field: a transparent textarea over the highlighted text, so
 * typing, selection, undo and the caret stay native.
 */
export function CodeEditor(props: {
  readonly value: string;
  readonly label: string;
  readonly invalid: boolean;
  readonly onInput: (text: string) => void;
  readonly onFocus?: JSX.EventHandler<HTMLTextAreaElement, FocusEvent>;
  readonly onBlur?: JSX.EventHandler<HTMLTextAreaElement, FocusEvent>;
}) {
  let layer: HTMLPreElement | undefined;
  // A trailing line break needs a character after it to take up a line.
  const html = createMemo(() =>
    highlightJson(props.value.endsWith('\n') ? `${props.value} ` : props.value),
  );
  const syncScroll = (input: HTMLTextAreaElement) => {
    if (layer) layer.style.transform = `translate(${-input.scrollLeft}px, ${-input.scrollTop}px)`;
  };

  return (
    <div class={cx(styles.editor, props.invalid && styles.editorInvalid)}>
      <pre
        class={cx(styles.code, styles.editorLayer)}
        aria-hidden="true"
        ref={element => (layer = element)}
        innerHTML={html()}
      />
      <textarea
        class={cx(styles.code, styles.editorInput)}
        aria-label={props.label}
        aria-invalid={props.invalid ? 'true' : undefined}
        spellcheck={false}
        autocapitalize="off"
        autocomplete="off"
        value={props.value}
        onFocus={props.onFocus}
        onBlur={props.onBlur}
        onScroll={event => syncScroll(event.currentTarget)}
        onInput={event => {
          props.onInput(event.currentTarget.value);
          syncScroll(event.currentTarget);
        }}
        onKeyDown={event => {
          // Tab indents by two spaces instead of leaving the field; Escape leaves it.
          if (event.key !== 'Tab' || event.shiftKey || event.altKey || event.metaKey) return;
          event.preventDefault();
          const input = event.currentTarget;
          input.setRangeText('  ', input.selectionStart, input.selectionEnd, 'end');
          props.onInput(input.value);
        }}
      />
    </div>
  );
}

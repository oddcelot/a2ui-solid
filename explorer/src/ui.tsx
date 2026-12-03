import {createMemo, For} from 'solid-js';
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

/**
 * A header button that opens a panel of settings. The panel is a native
 * popover: it opens in the top layer, closes on Escape or a click outside,
 * and sits under its button through CSS anchor positioning.
 */
export function Menu(props: {
  readonly id: string;
  readonly icon: string;
  readonly label: string;
  /** The current setting, shown on the button. */
  readonly summary?: string;
  readonly children: JSX.Element;
}) {
  const anchor = `--${props.id}`;
  return (
    <>
      <button
        class={styles.menuButton}
        popovertarget={props.id}
        style={{'anchor-name': anchor}}
        aria-label={props.summary ? `${props.label}: ${props.summary}` : props.label}
        title={props.summary ? `${props.label}: ${props.summary}` : props.label}
      >
        <Icon name={props.icon} />
        <span class={styles.menuButtonLabel}>{props.label}</span>
        {props.summary ? <span class={styles.menuButtonSummary}>{props.summary}</span> : null}
        <Icon name="expand_more" class={styles.menuChevron} />
      </button>
      <div
        id={props.id}
        popover="auto"
        class={styles.menuPanel}
        style={{'position-anchor': anchor}}
        aria-label={props.label}
      >
        {props.children}
      </div>
    </>
  );
}

/** A labeled group of exclusive options, each with a one-line description. */
export function OptionGroup<T extends string>(props: {
  readonly legend: string;
  readonly name: string;
  readonly options: readonly {readonly id: T; readonly label: string; readonly title: string}[];
  readonly value: T;
  readonly disabled?: boolean;
  readonly onChange: (id: T) => void;
}) {
  return (
    <fieldset class={styles.optionGroup} disabled={props.disabled}>
      <legend>{props.legend}</legend>
      <For each={props.options}>
        {option => (
          <label class={styles.option}>
            <input
              type="radio"
              name={props.name}
              value={option.id}
              checked={props.value === option.id}
              onChange={() => props.onChange(option.id)}
            />
            <span class={styles.optionText}>
              <span class={styles.optionLabel}>{option.label}</span>
              <span class={styles.optionDescription}>{option.title}</span>
            </span>
          </label>
        )}
      </For>
    </fieldset>
  );
}

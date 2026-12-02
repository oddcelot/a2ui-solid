import {createEffect, createMemo, createSignal, For, Show} from 'solid-js';
import styles from './app.module.css';
import type {Example} from './examples';
import {groupExamples, matchesSearch} from './groups';
import {cx, Icon} from './ui';

/** The example list: a search box and the examples in collapsible groups. */
export function Sidebar(props: {
  readonly examples: readonly Example[];
  readonly selectedId: string;
  readonly onSelect: (id: string) => void;
  /** Receives the search input, so the app can focus it with `/`. */
  readonly searchRef: (element: HTMLInputElement) => void;
}) {
  const [query, setQuery] = createSignal('');
  const [closed, setClosed] = createSignal<ReadonlySet<string>>(new Set());
  let list: HTMLDivElement | undefined;

  const groups = createMemo(() => {
    const q = query();
    return groupExamples(props.examples)
      .map(group => ({...group, examples: group.examples.filter(item => matchesSearch(item, q))}))
      .filter(group => group.examples.length > 0);
  });
  const searching = () => query().trim().length > 0;
  const isOpen = (name: string, examples: readonly Example[]) =>
    searching() || !closed().has(name) || examples.some(item => item.id === props.selectedId);
  const toggle = (name: string) =>
    void setClosed(previous => {
      const next = new Set(previous);
      if (next.has(name)) next.delete(name);
      else next.add(name);
      return next;
    });

  // Keeps the selected example in view, for j/k and links.
  createEffect(
    () => props.selectedId,
    () => {
      // A block body: scrollIntoView can return a promise, which is not a cleanup.
      list?.querySelector('[aria-current="page"]')?.scrollIntoView({block: 'nearest'});
    },
  );

  return (
    <nav class={styles.sidebar} aria-label="Examples">
      <div class={styles.search}>
        <Icon name="search" />
        <input
          ref={props.searchRef}
          type="search"
          placeholder="Search examples"
          aria-label="Search examples"
          value={query()}
          onInput={event => setQuery(event.currentTarget.value)}
          onKeyDown={event => {
            if (event.key === 'Escape') {
              setQuery('');
              event.currentTarget.blur();
            } else if (event.key === 'Enter') {
              const first = groups()[0]?.examples[0];
              if (first) props.onSelect(first.id);
            }
          }}
        />
        <kbd class={styles.kbd} aria-hidden="true">
          /
        </kbd>
      </div>
      <div class={styles.groupList} ref={element => (list = element)}>
        <For each={groups()} keyed={group => group.name}>
          {group => (
            <section class={styles.group}>
              <button
                class={styles.groupHeader}
                aria-expanded={isOpen(group().name, group().examples) ? 'true' : 'false'}
                onClick={() => toggle(group().name)}
              >
                <Icon
                  name="chevron_right"
                  class={cx(
                    styles.groupChevron,
                    isOpen(group().name, group().examples) && styles.groupChevronOpen,
                  )}
                />
                <span>{group().name}</span>
                <span class={styles.groupCount}>{group().examples.length}</span>
              </button>
              <Show when={isOpen(group().name, group().examples)}>
                <ul class={styles.exampleList}>
                  <For each={group().examples} keyed={item => item.id}>
                    {item => (
                      <li>
                        <a
                          class={styles.exampleLink}
                          href={`#${encodeURIComponent(item().id)}`}
                          aria-current={item().id === props.selectedId ? 'page' : undefined}
                          onClick={event => {
                            event.preventDefault();
                            props.onSelect(item().id);
                          }}
                        >
                          {item().title}
                        </a>
                      </li>
                    )}
                  </For>
                </ul>
              </Show>
            </section>
          )}
        </For>
        <Show when={groups().length === 0}>
          <p class={styles.emptyState}>No examples match “{query()}”.</p>
        </Show>
      </div>
      <p class={styles.sidebarHint}>
        <kbd class={styles.kbd}>j</kbd> <kbd class={styles.kbd}>k</kbd> next and previous
      </p>
    </nav>
  );
}

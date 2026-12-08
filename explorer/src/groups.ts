import type {Example} from './examples';

/** The side bar groups, in order, and the example ids (file stems) in each. */
const GROUPS: readonly {readonly name: string; readonly ids: readonly string[]}[] = [
  {
    name: 'Getting started',
    ids: [
      'solid-components',
      'scaffold-simple-text',
      'scaffold-row-layout',
      'scaffold-interactive-button',
      'scaffold-simple-login-form',
      'scaffold-complex-layout',
      'scaffold-formatted-text',
      'scaffold-incremental',
    ],
  },
  {
    name: 'Forms and input',
    ids: [
      'login-form',
      'email-compose',
      'coffee-order',
      'notification-permission',
      'software-purchase',
      'advanced-form-validator',
      'live-invitation-builder',
    ],
  },
  {
    name: 'Cards',
    ids: [
      'flight-status',
      'weather-current',
      'product-card',
      'task-card',
      'user-profile',
      'contact-card',
      'restaurant-card',
      'recipe-card',
      'event-detail',
      'chat-message',
      'credit-card',
      'account-balance',
      'purchase-complete',
      'shipping-status',
    ],
  },
  {
    name: 'Media',
    ids: [
      'image-gallery',
      'music-player',
      'track-list',
      'podcast-episode',
      'movie-card',
      'sports-player',
    ],
  },
  {
    name: 'Data and dashboards',
    ids: [
      'stats-card',
      'workout-summary',
      'step-counter',
      'countdown-timer',
      'calendar-day',
      'incremental-dashboard',
      'financial-data-grid',
    ],
  },
  {
    name: 'Layout and rendering',
    ids: ['child-list-template', 'native-grid', 'markdown-text', 'modal', 'modal-sample'],
  },
  {name: 'MCP apps', ids: ['mcp-app-3d-geometry']},
];

export interface ExampleGroup {
  readonly name: string;
  readonly examples: readonly Example[];
}

/**
 * Sorts examples into the side bar groups, keeping the group order and the
 * order within each group. Examples no group lists go to "More examples".
 * Empty groups are left out.
 */
export function groupExamples(examples: readonly Example[]): ExampleGroup[] {
  const byId = new Map(examples.map(example => [example.id, example]));
  const placed = new Set<string>();
  const groups: ExampleGroup[] = [];
  for (const group of GROUPS) {
    const members = group.ids.flatMap(id => {
      const example = byId.get(id);
      if (!example) return [];
      placed.add(id);
      return [example];
    });
    if (members.length > 0) groups.push({name: group.name, examples: members});
  }
  const rest = examples.filter(example => !placed.has(example.id));
  if (rest.length > 0) groups.push({name: 'More examples', examples: rest});
  return groups;
}

/** Whether an example matches a search: every word is in its title or file name. */
export function matchesSearch(example: Example, query: string): boolean {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return true;
  const text = `${example.title} ${example.filename}`.toLowerCase();
  return words.every(word => text.includes(word));
}

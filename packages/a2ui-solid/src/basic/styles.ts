/*
 * Copyright 2024 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *      https://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 *
 * Modified for a2ui-solid.
 */

// The styles of web_core's basic catalog elements. Each Solid host has the
// box its Lit element has (none for Text; the flex container itself for Row
// and Column), so the CSS carries over, and the CSS variables are the same: a
// theme styles both renderings alike.

const PENDING = `
/* A value bound to data that has not arrived yet. */
.a2ui-pending {
  background-color: var(--a2ui-skeleton-color, color-mix(in srgb, currentColor 12%, transparent));
  background-image: linear-gradient(90deg, transparent 0, var(--a2ui-skeleton-shine, color-mix(in srgb, currentColor 7%, transparent)) 50%, transparent 100%);
  background-size: 200% 100%;
  background-repeat: no-repeat;
  animation: a2ui-pending-shine var(--a2ui-skeleton-duration, 1.6s) cubic-bezier(0.4, 0, 0.2, 1) infinite;
}
@keyframes a2ui-pending-shine {
  from { background-position: 150% 0; }
  to { background-position: -50% 0; }
}
@media (prefers-reduced-motion: reduce) {
  .a2ui-pending { animation: none; background-image: none; }
}
`;

/**
 * Text. Variables: `--a2ui-text-color-text`, `--a2ui-text-caption-color`,
 * `--a2ui-text-a-color`, `--a2ui-text-a-font-weight`, and the theme's font
 * sizes and line heights.
 */
export const TEXT_STYLES = `
.a2ui-text p, .a2ui-text h1, .a2ui-text h2, .a2ui-text h3, .a2ui-text h4, .a2ui-text h5,
.a2ui-text h6, .a2ui-text ol, .a2ui-text ul, .a2ui-text li, .a2ui-text blockquote, .a2ui-text pre {
  margin: var(--_a2ui-text-margin, 0);
}
.a2ui-text {
  color: var(--_a2ui-text-color, var(--a2ui-text-color-text, var(--a2ui-color-on-background)));
}
.a2ui-text h1, .a2ui-text h2, .a2ui-text h3, .a2ui-text h4, .a2ui-text h5, .a2ui-text h6 {
  font-family: var(--a2ui-font-family-title, inherit);
  line-height: var(--a2ui-line-height-headings, 1.2);
}
.a2ui-text h1 { font-size: var(--a2ui-font-size-2xl); }
.a2ui-text h2 { font-size: var(--a2ui-font-size-xl); }
.a2ui-text h3 { font-size: var(--a2ui-font-size-l); }
.a2ui-text p, .a2ui-text h4 { font-size: var(--a2ui-font-size-m); }
.a2ui-text h5 { font-size: var(--a2ui-font-size-s); }
.a2ui-text p { line-height: var(--a2ui-line-height-body, 1.5); }
.a2ui-text.a2ui-text-caption {
  font-size: var(--a2ui-font-size-xs);
  color: var(--a2ui-text-caption-color, light-dark(#666, #aaa));
}
.a2ui-text a {
  color: var(--a2ui-text-a-color, inherit);
  font-weight: var(--a2ui-text-a-font-weight, inherit);
}
${PENDING}
/* A text placeholder sits on the line, so the line keeps its real height. */
.a2ui-text .a2ui-pending {
  display: inline-block;
  width: var(--a2ui-pending-text-width, 7em);
  max-width: 100%;
  height: 0.7em;
  border-radius: var(--a2ui-skeleton-radius, 6px);
}
.a2ui-text.a2ui-text-caption .a2ui-pending { width: var(--a2ui-pending-text-width, 5em); }
`;

/**
 * Image. Variables: `--a2ui-image-border-radius`, `--a2ui-image-icon-size`,
 * `--a2ui-image-avatar-size`, `--a2ui-image-small-feature-size`,
 * `--a2ui-image-large-feature-size`, `--a2ui-image-header-size`.
 */
export const IMAGE_STYLES = `
.a2ui-image {
  display: block;
  max-width: 100%;
  height: auto;
  border-radius: var(--a2ui-image-border-radius, 0);
}
.a2ui-image.a2ui-image-icon {
  width: var(--a2ui-image-icon-size, 24px);
  height: var(--a2ui-image-icon-size, 24px);
}
.a2ui-image.a2ui-image-avatar {
  width: var(--a2ui-image-avatar-size, 40px);
  height: var(--a2ui-image-avatar-size, 40px);
  border-radius: 50%;
}
/* Fixed sizes keep their size: in a Row next to text, a round avatar would otherwise turn oval. */
a2ui-solid-basic-image:has(> .a2ui-image-icon),
a2ui-solid-basic-image:has(> .a2ui-image-avatar) { flex-shrink: 0; }
.a2ui-image.a2ui-image-smallFeature { max-width: var(--a2ui-image-small-feature-size, 100px); }
.a2ui-image.a2ui-image-largeFeature { max-height: var(--a2ui-image-large-feature-size, 400px); }
.a2ui-image.a2ui-image-header { height: var(--a2ui-image-header-size, 200px); }
${PENDING}
/* An image placeholder takes the variant's own size. */
span.a2ui-image.a2ui-pending { width: 100%; aspect-ratio: 16 / 10; }
span.a2ui-image.a2ui-image-icon.a2ui-pending,
span.a2ui-image.a2ui-image-avatar.a2ui-pending { aspect-ratio: 1; }
span.a2ui-image.a2ui-image-icon.a2ui-pending { width: var(--a2ui-image-icon-size, 24px); }
span.a2ui-image.a2ui-image-avatar.a2ui-pending { width: var(--a2ui-image-avatar-size, 40px); }
span.a2ui-image.a2ui-image-header.a2ui-pending { aspect-ratio: auto; }
`;

/**
 * Icon. Variables: `--a2ui-icon-size`, `--a2ui-icon-color`,
 * `--a2ui-icon-font-family`, `--a2ui-icon-font-variation-settings`.
 */
export const ICON_STYLES = `
.a2ui-icon {
  display: inline-block;
  width: var(--a2ui-icon-size, 24px);
  height: var(--a2ui-icon-size, 24px);
  font-size: var(--a2ui-icon-size, 24px);
  font-style: normal;
  font-weight: normal;
  font-family: var(--a2ui-icon-font-family, 'Material Icons', 'Material Symbols Outlined');
  color: var(--a2ui-icon-color, var(--a2ui-text-color-text, var(--a2ui-color-on-background, #333)));
  font-variation-settings: var(--a2ui-icon-font-variation-settings, 'FILL' 1);
  line-height: 1;
  text-transform: none;
  letter-spacing: normal;
  word-wrap: normal;
  white-space: nowrap;
  direction: ltr;
  -webkit-font-smoothing: antialiased;
  text-rendering: optimizeLegibility;
  -moz-osx-font-smoothing: grayscale;
  font-feature-settings: 'liga';
  vertical-align: middle;
}
.a2ui-icon.a2ui-icon-svg { fill: currentColor; }
`;

/** Divider. Variables: `--a2ui-divider-border`, `--a2ui-divider-spacing`. */
export const DIVIDER_STYLES = `
.a2ui-divider {
  border: 0;
  border-top: var(--a2ui-divider-border, var(--a2ui-border-width, 1px) solid var(--a2ui-color-border, #ccc));
  margin: var(--a2ui-divider-spacing, var(--a2ui-spacing-m, 16px)) 0;
  width: 100%;
}
.a2ui-divider.a2ui-divider-vertical {
  width: var(--a2ui-border-width, 1px);
  height: 100%;
  margin: 0 var(--a2ui-divider-spacing, var(--a2ui-spacing-m, 16px));
  border-top: 0;
  border-left: var(--a2ui-divider-border, var(--a2ui-border-width, 1px) solid var(--a2ui-color-border, #ccc));
}
`;

/**
 * Button. Variables: `--a2ui-button-padding`, `--a2ui-button-border-radius`,
 * `--a2ui-button-border`, `--a2ui-button-margin`, `--a2ui-button-background`,
 * `--a2ui-button-box-shadow`, `--a2ui-button-font-weight`.
 */
export const BUTTON_STYLES = `
.a2ui-button {
  padding: var(--a2ui-button-padding, var(--a2ui-spacing-m, 0.5rem) var(--a2ui-spacing-l, 1rem));
  border-radius: var(--a2ui-button-border-radius, var(--a2ui-spacing-s, 0.25rem));
  border: var(--a2ui-button-border, var(--a2ui-border-width, 1px) solid var(--a2ui-color-border, #ccc));
  cursor: pointer;
  margin: var(--a2ui-button-margin, var(--a2ui-spacing-m, 0.5rem));
  background: var(--a2ui-button-background, var(--a2ui-color-surface, #fff));
  box-shadow: var(--a2ui-button-box-shadow, none);
  font-weight: var(--a2ui-button-font-weight, normal);
  --_a2ui-text-margin: 0;
  --_a2ui-text-color: var(--a2ui-color-on-secondary, #333);
  color: var(--_a2ui-text-color);
}
.a2ui-button:hover { background-color: var(--a2ui-color-secondary-hover, #ddd); }
.a2ui-button.a2ui-button-primary {
  background: var(--a2ui-color-primary, #17e);
  --_a2ui-text-color: var(--a2ui-color-on-primary, #fff);
  color: var(--_a2ui-text-color);
  border: none;
}
.a2ui-button.a2ui-button-primary:hover { background-color: var(--a2ui-color-primary-hover, #fbd); }
.a2ui-button.a2ui-button-borderless {
  background: none;
  border: none;
  padding: 0;
  color: var(--a2ui-color-primary, #17e);
}
.a2ui-button:disabled { cursor: not-allowed; opacity: 0.5; }
`;

/** Row. Variable: `--a2ui-row-gap`. */
export const ROW_STYLES = `
a2ui-solid-basic-row {
  display: flex;
  flex-direction: row;
  gap: var(--a2ui-row-gap, var(--a2ui-spacing-m));
}
`;

/** Column. Variables: `--a2ui-column-gap`, `--a2ui-column-width`. */
export const COLUMN_STYLES = `
a2ui-solid-basic-column {
  display: flex;
  flex-direction: column;
  width: var(--a2ui-column-width, 100%);
  gap: var(--a2ui-column-gap, var(--a2ui-spacing-m));
}
`;

/**
 * Card. Variables: `--a2ui-card-padding`, `--a2ui-card-border-radius`,
 * `--a2ui-card-box-shadow`, `--a2ui-card-background`, `--a2ui-card-border`,
 * `--a2ui-card-margin`.
 */
export const CARD_STYLES = `
.a2ui-card {
  padding: var(--a2ui-card-padding, var(--a2ui-spacing-m, 16px));
  border-radius: var(--a2ui-card-border-radius, var(--a2ui-border-radius, 8px));
  box-shadow: var(--a2ui-card-box-shadow, 0 2px 4px rgba(0, 0, 0, 0.1));
  background: var(--a2ui-card-background, var(--a2ui-color-surface, #fff));
  color: var(--a2ui-color-on-surface, #333);
  border: var(--a2ui-card-border, var(--a2ui-border-width, 1px) solid var(--a2ui-color-border, #ccc));
  margin: var(--a2ui-card-margin, var(--a2ui-spacing-m, 16px));
}
`;

/** List. Variables: `--a2ui-list-padding`, `--a2ui-list-gap`. */
export const LIST_STYLES = `
.a2ui-list {
  display: flex;
  padding-inline-start: var(--a2ui-list-padding, var(--a2ui-spacing-l, 24px));
  margin: 0;
}
.a2ui-list.a2ui-list-vertical {
  flex-direction: column;
  gap: var(--a2ui-list-gap, var(--a2ui-spacing-s, 8px));
}
.a2ui-list.a2ui-list-horizontal {
  flex-direction: row;
  gap: var(--a2ui-list-gap, var(--a2ui-spacing-m, 16px));
  list-style-position: inside;
}
.a2ui-list-item-none { display: block; }
.a2ui-list-horizontal .a2ui-list-item-none { display: inline-block; }
`;

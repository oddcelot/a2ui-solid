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

import {createMemo, Show} from 'solid-js';
import {sanitizeMediaUrl} from '@a2ui/web_core/universal';
import {defineBasicView, hasValue, stringProp} from './basic-view';
import {
  AUDIO_PLAYER_STYLES,
  DIVIDER_STYLES,
  ICON_STYLES,
  IMAGE_STYLES,
  VIDEO_STYLES,
} from './styles';

const FIT_MAP: Record<string, string> = {
  contain: 'contain',
  cover: 'cover',
  fill: 'fill',
  none: 'none',
  scaleDown: 'scale-down',
};

export const Image = defineBasicView('Image', IMAGE_STYLES, 'box', view => {
  const {props} = view;
  const variant = () => stringProp(props['variant']) || 'default';
  const fit = () => {
    const raw = stringProp(props['fit']) || 'cover';
    return FIT_MAP[raw] ?? raw;
  };
  const url = () => sanitizeMediaUrl(stringProp(props['url']));
  const pending = createMemo(() => !url() && view.awaitingData('url'));

  return (
    <Show
      when={!pending()}
      fallback={
        // The URL's data has not arrived: a placeholder with the variant's own
        // size, so the image takes its place without moving anything.
        <span class={`a2ui-image a2ui-image-${variant()} a2ui-pending`} aria-hidden="true" />
      }
    >
      <img
        src={url() ?? undefined}
        alt={view.label() ?? stringProp(props['description']) ?? ''}
        aria-description={view.description()}
        style={`object-fit: ${fit()}`}
        class={`a2ui-image a2ui-image-${variant()}`}
      />
    </Show>
  );
});

const ICON_NAME_OVERRIDES: Record<string, string> = {
  play: 'play_arrow',
  rewind: 'fast_rewind',
  favoriteOff: 'favorite_border',
  starOff: 'star_border',
};

function toMaterialIconName(name: string): string {
  return ICON_NAME_OVERRIDES[name] ?? name.replace(/[A-Z]/g, letter => `_${letter.toLowerCase()}`);
}

export const Icon = defineBasicView('Icon', ICON_STYLES, 'box', view => {
  const {props} = view;
  const {label, description} = view;
  const decorative = () => label() === undefined && description() === undefined;
  const svgPath = () => {
    const name = props['name'];
    return name && typeof name === 'object' && 'svgPath' in name
      ? String((name as {svgPath: unknown}).svgPath)
      : undefined;
  };

  return (
    <Show
      when={svgPath() === undefined}
      fallback={
        <svg
          class="a2ui-icon a2ui-icon-svg"
          viewBox="0 0 24 24"
          role={label() !== undefined ? 'img' : undefined}
          aria-label={label()}
          aria-description={description()}
          aria-hidden={decorative() ? 'true' : undefined}
        >
          <path d={svgPath()} />
        </svg>
      }
    >
      <i
        class="material-icons a2ui-icon"
        role={label() !== undefined ? 'img' : undefined}
        aria-label={label()}
        aria-description={description()}
        aria-hidden={decorative() ? 'true' : undefined}
      >
        {toMaterialIconName(stringProp(props['name']) ?? '')}
      </i>
    </Show>
  );
});

export const Divider = defineBasicView('Divider', DIVIDER_STYLES, 'box', view => {
  const {props} = view;
  const axis = () => stringProp(props['axis']) ?? 'horizontal';
  return (
    <hr
      class={`a2ui-divider a2ui-divider-${axis()}`}
      aria-orientation={axis() === 'vertical' ? 'vertical' : undefined}
      aria-label={view.label()}
      aria-description={view.description()}
    />
  );
});

export const Video = defineBasicView('Video', VIDEO_STYLES, 'box', view => {
  const {props} = view;
  return (
    <div class="a2ui-video-container">
      <video
        src={sanitizeMediaUrl(stringProp(props['url'])) ?? undefined}
        // `posterUrl` is new in v1.0.
        poster={sanitizeMediaUrl(stringProp(props['posterUrl'])) ?? undefined}
        controls
        class="a2ui-video"
        aria-label={view.label()}
        aria-description={view.description()}
      >
        Your browser does not support the video tag.
      </video>
    </div>
  );
});

export const AudioPlayer = defineBasicView('AudioPlayer', AUDIO_PLAYER_STYLES, 'box', view => {
  const {props} = view;
  const descriptionId = `${view.domId}-desc`;
  const hasDescription = () => hasValue(props['description']);
  return (
    <div class="a2ui-audio-player">
      <Show when={hasDescription()}>
        <div id={descriptionId} class="a2ui-audio-description">
          {String(props['description'])}
        </div>
      </Show>
      <audio
        src={sanitizeMediaUrl(stringProp(props['url'])) ?? undefined}
        controls
        class="a2ui-audio"
        aria-label={view.label()}
        aria-labelledby={view.label() === undefined && hasDescription() ? descriptionId : undefined}
        aria-description={view.description()}
      >
        Your browser does not support the audio tag.
      </audio>
    </div>
  );
});

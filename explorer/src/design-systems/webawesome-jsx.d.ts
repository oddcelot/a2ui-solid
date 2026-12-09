// JSX types for the Web Awesome elements webawesome.tsx uses, from the
// HTMLElementTagNameMap entries the components declare. Attributes are written
// as attributes; live values (value, checked, open) as `prop:`.
import type {JSX} from '@solidjs/web';
import type {} from '@awesome.me/webawesome/dist/components/button/button.js';
import type {} from '@awesome.me/webawesome/dist/components/card/card.js';
import type {} from '@awesome.me/webawesome/dist/components/checkbox/checkbox.js';
import type {} from '@awesome.me/webawesome/dist/components/dialog/dialog.js';
import type {} from '@awesome.me/webawesome/dist/components/divider/divider.js';
import type {} from '@awesome.me/webawesome/dist/components/input/input.js';
import type {} from '@awesome.me/webawesome/dist/components/radio/radio.js';
import type {} from '@awesome.me/webawesome/dist/components/radio-group/radio-group.js';
import type {} from '@awesome.me/webawesome/dist/components/slider/slider.js';
import type {} from '@awesome.me/webawesome/dist/components/tab/tab.js';
import type {} from '@awesome.me/webawesome/dist/components/tab-group/tab-group.js';
import type {} from '@awesome.me/webawesome/dist/components/tab-panel/tab-panel.js';
import type {} from '@awesome.me/webawesome/dist/components/textarea/textarea.js';

type Wa<K extends keyof HTMLElementTagNameMap> = JSX.HTMLAttributes<HTMLElementTagNameMap[K]> &
  JSX.Properties<HTMLElementTagNameMap[K]> & {readonly [attribute: string]: unknown};

declare module '@solidjs/web' {
  namespace JSX {
    interface IntrinsicElements {
      'wa-button': Wa<'wa-button'>;
      'wa-card': Wa<'wa-card'>;
      'wa-checkbox': Wa<'wa-checkbox'>;
      'wa-dialog': Wa<'wa-dialog'>;
      'wa-divider': Wa<'wa-divider'>;
      'wa-input': Wa<'wa-input'>;
      'wa-radio': Wa<'wa-radio'>;
      'wa-radio-group': Wa<'wa-radio-group'>;
      'wa-slider': Wa<'wa-slider'>;
      'wa-tab': Wa<'wa-tab'>;
      'wa-tab-group': Wa<'wa-tab-group'>;
      'wa-tab-panel': Wa<'wa-tab-panel'>;
      'wa-textarea': Wa<'wa-textarea'>;
    }
  }
}

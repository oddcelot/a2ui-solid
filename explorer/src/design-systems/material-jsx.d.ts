// JSX types for the Material Web elements material.tsx uses. Attributes are
// written as attributes; live values (value, checked, selected) as `prop:`.
import type {JSX} from '@solidjs/web';
import type {MdFilledButton} from '@material/web/button/filled-button.js';
import type {MdOutlinedButton} from '@material/web/button/outlined-button.js';
import type {MdTextButton} from '@material/web/button/text-button.js';
import type {MdCheckbox} from '@material/web/checkbox/checkbox.js';
import type {MdChipSet} from '@material/web/chips/chip-set.js';
import type {MdFilterChip} from '@material/web/chips/filter-chip.js';
import type {MdRadio} from '@material/web/radio/radio.js';
import type {MdSlider} from '@material/web/slider/slider.js';
import type {MdPrimaryTab} from '@material/web/tabs/primary-tab.js';
import type {MdTabs} from '@material/web/tabs/tabs.js';
import type {MdOutlinedTextField} from '@material/web/textfield/outlined-text-field.js';

type Md<T> = JSX.HTMLAttributes<T> & JSX.Properties<T> & {readonly [attribute: string]: unknown};

declare module '@solidjs/web' {
  namespace JSX {
    interface IntrinsicElements {
      'md-filled-button': Md<MdFilledButton>;
      'md-outlined-button': Md<MdOutlinedButton>;
      'md-text-button': Md<MdTextButton>;
      'md-outlined-text-field': Md<MdOutlinedTextField>;
      'md-checkbox': Md<MdCheckbox>;
      'md-radio': Md<MdRadio>;
      'md-slider': Md<MdSlider>;
      'md-tabs': Md<MdTabs>;
      'md-primary-tab': Md<MdPrimaryTab>;
      'md-chip-set': Md<MdChipSet>;
      'md-filter-chip': Md<MdFilterChip>;
    }
  }
}

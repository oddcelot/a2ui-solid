import {basicCatalog as litBasicCatalog} from '@a2ui/web_core/v0_9/basic_catalog';
import {withSolidBasicComponents} from '../../basic/index';

export {
  basicCatalogStyles,
  SOLID_BASIC_COMPONENTS,
  withSolidBasicComponents,
} from '../../basic/index';

/**
 * web_core's v0.9 basic catalog, with every
 * component rendered by Solid. It has the same id,
 * components, functions and theme, so agents need no change.
 */
export const basicCatalog = withSolidBasicComponents(litBasicCatalog);

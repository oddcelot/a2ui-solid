import {basicCatalog as litBasicCatalog} from '@a2ui/web_core/catalogs/basic/v1';
import {withSolidBasicComponents} from '../../basic/index';

export {
  basicCatalogStyles,
  SOLID_BASIC_COMPONENTS,
  withSolidBasicComponents,
} from '../../basic/index';

/**
 * web_core's v1.0 basic catalog, with every
 * component rendered by Solid. It has the same id,
 * components, functions and theme, so agents need no change.
 */
export const basicCatalog = withSolidBasicComponents(litBasicCatalog);

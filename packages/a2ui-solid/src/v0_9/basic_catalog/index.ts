import {basicCatalog as litBasicCatalog} from '@a2ui/web_core/v0_9/basic_catalog';
import {withSolidBasicComponents} from '../../basic/index';

export {SOLID_BASIC_COMPONENTS, withSolidBasicComponents} from '../../basic/index';

/**
 * web_core's v0.9 basic catalog, with Text, Image, Icon, Divider, Button,
 * Row, Column, Card and List rendered by Solid. It has the same id,
 * components, functions and theme, so agents need no change.
 */
export const basicCatalog = withSolidBasicComponents(litBasicCatalog);

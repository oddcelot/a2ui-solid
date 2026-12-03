import {injectBasicCatalogStyles} from '@a2ui/web_core/catalogs/basic/v1';
import {App} from './app';
import './styles.css';

// The app renders only in the browser (start mode's client rendering): the basic
// catalog's elements need the DOM.
if (typeof document !== 'undefined') injectBasicCatalogStyles();

export default App;

import {createSignal, For, isPending, Loading} from 'solid-js';
import {z} from 'zod';
import {renderMarkdown} from '@a2ui/markdown-it';
import {
  createComponentImplementation,
  createMarkdown,
  createNodeAction,
  type SolidCatalogComponent,
} from 'a2ui-solid';
import {withSolidBasicComponents} from 'a2ui-solid/catalogs/basic/v1';
import {Catalog} from '@a2ui/web_core';
import {basicCatalog} from '@a2ui/web_core/catalogs/basic/v1';
import {BASIC_FUNCTIONS, basicCatalog as basicCatalogV09} from '@a2ui/web_core/v0_9/basic_catalog';
import {CommonSchemas} from '@a2ui/web_core/v1_0';
import {customGridComponent} from './custom-grid';
import {customSliderComponent} from './custom-slider';
import {withMaterialComponents} from './design-systems/material';
import {withShadcnComponents} from './design-systems/shadcn';
import {withWebAwesomeComponents} from './design-systems/webawesome';

export const DEMO_CATALOG_ID = 'https://a2ui.org/explorer/solid/demo_catalog.json';

const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

/** A Markdown renderer slowed down so the pending state is visible. */
async function slowRenderMarkdown(markdown: string): Promise<string> {
  await sleep(600);
  return renderMarkdown(markdown);
}

/** Live Markdown preview: the render runs through the Solid async graph. */
const MarkdownPreview = createComponentImplementation(
  {
    name: 'MarkdownPreview',
    schema: z.object({markdown: CommonSchemas.DynamicString}),
  },
  ({props}) => {
    const html = createMarkdown(() => props.markdown, slowRenderMarkdown);
    return (
      <div class="demo-preview">
        <div class="demo-preview__label">
          Preview{' '}
          <span class="demo-badge" hidden={!isPending(() => html())}>
            rendering…
          </span>
        </div>
        <Loading fallback={<div class="demo-preview__loading">Rendering Markdown…</div>}>
          <div class="demo-preview__body" innerHTML={html() ?? ''} />
        </Loading>
      </div>
    );
  },
);

/** The rating component from the a2ui-solid README. */
const SolidRating = createComponentImplementation(
  {
    name: 'SolidRating',
    schema: z.object({
      value: CommonSchemas.DynamicNumber,
      label: CommonSchemas.DynamicString,
      action: CommonSchemas.Action.optional(),
    }),
  },
  ({props, accessibilityRef}) => {
    const submit = createNodeAction(() => props.action);
    return (
      <div class="demo-rating" ref={accessibilityRef} role="radiogroup" aria-label={props.label}>
        <span class="demo-rating__label">{props.label}</span>
        <span class="demo-rating__stars">
          <For each={[1, 2, 3, 4, 5]}>
            {star => (
              <button
                class="demo-rating__star"
                aria-pressed={star <= props.value ? 'true' : 'false'}
                disabled={submit.running()}
                onClick={() => {
                  props.setValue(star);
                  void submit.run();
                }}
              >
                ★
              </button>
            )}
          </For>
        </span>
      </div>
    );
  },
);

/**
 * A Solid button that runs its action through `createNodeAction`. With an
 * `openUrl` action it shows that the action runs inside the click, so the
 * browser lets it open a window.
 */
const SolidLinkButton = createComponentImplementation(
  {
    name: 'SolidLinkButton',
    schema: z.object({label: CommonSchemas.DynamicString, action: CommonSchemas.Action}),
  },
  ({props}) => {
    const open = createNodeAction(() => props.action);
    return (
      <button class="demo-link" disabled={open.running()} onClick={() => void open.run()}>
        {props.label}
      </button>
    );
  },
);

const galleryImage = z.object({url: z.string(), caption: z.string().optional()});

/**
 * A grid of captioned images, after the ImageGallery of CopilotKit's A2UI
 * playground (MIT). With more than three images the first one is featured at
 * double size when that fills the grid evenly.
 */
const ImageGallery = createComponentImplementation(
  {
    name: 'ImageGallery',
    schema: z.object({
      images: z.union([CommonSchemas.DataBinding, z.array(galleryImage)]),
      columns: CommonSchemas.DynamicNumber.optional(),
    }),
  },
  ({props}) => {
    const images = () => (Array.isArray(props.images) ? (props.images as GalleryImage[]) : []);
    const columns = () => Math.min(4, Math.max(2, Math.round(Number(props.columns) || 3)));
    // A 2x2 first image takes three extra cells; feature it when the last row is then full.
    const featured = () => images().length > 3 && (images().length + 3) % columns() === 0;
    return (
      <div class="demo-gallery">
        <div class="demo-gallery__grid" style={{'--columns': String(columns())}}>
          <For each={images()}>
            {(image, index) => {
              const [loaded, setLoaded] = createSignal(false);
              return (
                <figure
                  class="demo-gallery__item"
                  style={{'--index': String(index())}}
                  data-featured={index() === 0 && featured() ? '' : undefined}
                >
                  <img
                    src={image.url}
                    alt={image.caption ?? ''}
                    loading="lazy"
                    data-loaded={loaded() ? '' : undefined}
                    onLoad={() => setLoaded(true)}
                  />
                  {image.caption ? (
                    <figcaption class="demo-gallery__caption">{image.caption}</figcaption>
                  ) : null}
                </figure>
              );
            }}
          </For>
        </div>
      </div>
    );
  },
);
type GalleryImage = z.infer<typeof galleryImage>;

const demoCatalog = new Catalog<SolidCatalogComponent>(
  DEMO_CATALOG_ID,
  '1.0',
  [
    ...basicCatalog.components.values(),
    MarkdownPreview,
    SolidRating,
    SolidLinkButton,
    ImageGallery,
  ],
  [...basicCatalog.functions.values()],
);

/**
 * The v0.9 basic catalog with the explorer's custom components, under the
 * basic catalog's id, so v0.9 examples such as Native Grid can use them.
 */
const demoCatalogV09 = new Catalog<SolidCatalogComponent>(
  basicCatalogV09.id,
  '0.9',
  [
    ...(basicCatalogV09.components.values() as Iterable<SolidCatalogComponent>),
    customSliderComponent,
    customGridComponent,
  ],
  BASIC_FUNCTIONS,
  basicCatalogV09.themeSchema,
);

/**
 * Which design system draws the basic catalog's components: a2ui-solid's
 * Solid components, web_core's Lit elements, the shadcn-style Kobalte ones,
 * Material Web's or Web Awesome's.
 */
export type BasicRenderer = 'solid' | 'lit' | 'shadcn' | 'material' | 'webawesome';

/** The playground's catalogs with web_core's Lit basic components. */
const LIT_CATALOGS = [
  demoCatalog,
  basicCatalog as Catalog<SolidCatalogComponent>,
  demoCatalogV09,
] as const;

/**
 * The playground's catalogs, with the basic components rendered by Solid
 * (a2ui-solid's) or by Lit (web_core's).
 */
export const CATALOGS: Record<BasicRenderer, readonly Catalog<SolidCatalogComponent>[]> = {
  lit: LIT_CATALOGS,
  solid: LIT_CATALOGS.map(catalog => withSolidBasicComponents(catalog)),
  shadcn: LIT_CATALOGS.map(catalog => withShadcnComponents(withSolidBasicComponents(catalog))),
  material: LIT_CATALOGS.map(catalog => withMaterialComponents(withSolidBasicComponents(catalog))),
  webawesome: LIT_CATALOGS.map(catalog =>
    withWebAwesomeComponents(withSolidBasicComponents(catalog)),
  ),
};

/**
 * Loads a design system's web components and styles the first time it is
 * picked; they stay out of the page until then.
 */
export const DESIGN_LOADERS: Partial<Record<BasicRenderer, () => Promise<unknown>>> = {
  material: () => import('./design-systems/material-elements'),
  webawesome: () => import('./design-systems/webawesome-elements'),
};

/** The Solid demo, as agent messages. */
export const solidDemo = {
  title: 'Solid Components',
  description:
    'Solid components inside the basic catalog: a Markdown preview rendered through the async graph, a rating that writes the data model and runs an action, and buttons that open a link from the click (user activation).',
  messages: [
    {
      version: '1.0',
      createSurface: {
        surfaceId: 'solid-demo',
        catalogId: DEMO_CATALOG_ID,
        dataModel: {draft: '**Hello** from _Solid 2_.\n\n- Lists\n- `code`', rating: 3},
        components: [
          {id: 'root', component: 'Card', child: 'column'},
          {
            id: 'column',
            component: 'Column',
            children: ['title', 'intro', 'editor', 'preview', 'divider', 'rating', 'links'],
          },
          {id: 'title', component: 'Text', text: '## Solid components'},
          {
            id: 'intro',
            component: 'Text',
            text: 'The text field below is a basic catalog element. The preview and the rating are Solid components inside the same Column.',
            variant: 'caption',
          },
          {id: 'editor', component: 'TextField', label: 'Markdown', value: {'@path': '/draft'}},
          {id: 'preview', component: 'MarkdownPreview', markdown: {'@path': '/draft'}},
          {id: 'divider', component: 'Divider'},
          {
            id: 'rating',
            component: 'SolidRating',
            label: 'Rate this demo',
            value: {'@path': '/rating'},
            action: {event: {name: 'rated', context: {rating: {'@path': '/rating'}}}},
          },
          {id: 'links', component: 'Column', align: 'start', children: ['solid_link', 'lit_link']},
          {
            id: 'solid_link',
            component: 'SolidLinkButton',
            label: 'Open a2ui.org (Solid)',
            action: {functionCall: {'@call': 'openUrl', args: {url: 'https://a2ui.org/'}}},
          },
          {
            id: 'lit_link',
            component: 'Button',
            child: 'lit_link_text',
            action: {functionCall: {'@call': 'openUrl', args: {url: 'https://a2ui.org/'}}},
          },
          {id: 'lit_link_text', component: 'Text', text: 'Open a2ui.org (basic catalog)'},
        ],
      },
    },
  ],
};

const unsplash = (id: string) => `https://images.unsplash.com/photo-${id}?w=480&h=480&fit=crop`;

/** The image gallery, with its images bound to the data model. */
export const galleryDemo = {
  title: 'Image Gallery',
  description:
    'A custom Solid component in the demo catalog: a grid of captioned images read from the data model. The first image is featured when that fills the grid. Images fade in once loaded; the cards and texts arrive with @starting-style transitions.',
  messages: [
    {
      version: '1.0',
      createSurface: {
        surfaceId: 'gallery',
        catalogId: DEMO_CATALOG_ID,
        dataModel: {
          photos: [
            {url: unsplash('1470225620780-dba8ba36b745'), caption: 'Festival night'},
            {url: unsplash('1493225457124-a3eb161ffa5f'), caption: 'Soundcheck'},
            {url: unsplash('1511379938547-c1f69419868d'), caption: 'Studio'},
            {url: unsplash('1507838153414-b4b713384a76'), caption: 'Sheet music'},
            {url: unsplash('1511795409834-ef04bbd61622'), caption: 'The venue'},
            {url: unsplash('1517248135467-4c7edcad34c4'), caption: 'After the show'},
          ],
        },
        components: [
          {id: 'root', component: 'Card', child: 'column'},
          {id: 'column', component: 'Column', children: ['title', 'intro', 'gallery']},
          {id: 'title', component: 'Text', text: '## Tour photos'},
          {
            id: 'intro',
            component: 'Text',
            text: 'Six images, bound to /photos.',
            variant: 'caption',
          },
          {id: 'gallery', component: 'ImageGallery', images: {'@path': '/photos'}, columns: 3},
        ],
      },
    },
  ],
};

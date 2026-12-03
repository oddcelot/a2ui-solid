import {HydrationScript, type JSX} from '@solidjs/web';
import {skeletonStyles} from 'a2ui-solid';
import {basicCatalogStyles} from 'a2ui-solid/catalogs/basic/v1';

/** The page around the app. The surface's styles are in the head, so its HTML is styled as it streams in. */
export default function Document(props: {readonly children?: JSX.Element}) {
  return (
    <html lang="en">
      <head>
        <meta charset="UTF-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <title>A2UI Solid: server-rendered streaming</title>
        <style innerHTML={basicCatalogStyles() + skeletonStyles()} />
        {/* Solid's bootstrap: the scripts that swap streamed parts into place need it. */}
        <HydrationScript />
      </head>
      <body>{props.children}</body>
    </html>
  );
}

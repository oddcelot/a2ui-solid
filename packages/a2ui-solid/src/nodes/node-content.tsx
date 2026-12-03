import type {Element} from 'solid-js';
import {type ComponentNode, isComponentNode, type SurfaceModel} from '@a2ui/web_core';
import {useA2uiSurface} from '../surface/context';
import type {NodeBuildChild, SolidCatalogComponent, SolidComponentImplementation} from '../types';
import {ChildNode, UnresolvedChildReference} from './child-node';

/** The surface of a node rendered outside any `A2uiSurface`, such as in a Lit app. */
function surfaceOfNode(node: ComponentNode): SurfaceModel<SolidCatalogComponent> | undefined {
  return node.context?.dataContext.surface as SurfaceModel<SolidCatalogComponent> | undefined;
}

/** Whether a catalog entry has a Solid view. */
export function isSolidImplementation(
  implementation: unknown,
): implementation is SolidComponentImplementation {
  return (
    !!implementation &&
    typeof (implementation as Partial<SolidComponentImplementation>).view === 'function'
  );
}

/**
 * The content of a Solid host element: the node's Solid view, with a
 * `buildChild` that renders child nodes as their elements.
 */
export function NodeContent(props: {readonly node: ComponentNode}): Element {
  const node = props.node;
  const surface = useA2uiSurface() ?? surfaceOfNode(node);

  const buildChild: NodeBuildChild = (child, basePath) => {
    if (isComponentNode(child)) {
      return <ChildNode node={child} parent={node} parentType={node.type} />;
    }
    // The resolver turns every child reference it can identify into a node, so
    // a leftover id was never classified. Name the two causes an author can have.
    const detail = surface?.componentsModel.get(child)
      ? 'the component exists, but the catalog schema does not mark the referencing ' +
        'property as a component id. Use componentId() or childList() from @a2ui/web_core.'
      : 'no component with this id exists on the surface.';
    return (
      <UnresolvedChildReference
        surface={surface}
        id={child}
        requestedPath={basePath ?? node.dataPath}
        detail={detail}
        parentType={node.type}
      />
    );
  };

  const implementation = node.impl;
  if (node.disposed || !isSolidImplementation(implementation)) return null;
  const View = implementation.view;
  return <View node={node as ComponentNode<SolidCatalogComponent>} buildChild={buildChild} />;
}

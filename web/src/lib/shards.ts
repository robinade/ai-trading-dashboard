import type { J } from './data';

/**
 * Rebuilds one large JSON file from fragments (backtest-fragments-v1 in SCHEMA.md). Shards must be passed in index order,
 * because a container always comes before what goes inside it.
 */
export function mergeShards(shards: J[]): J {
  let root: J;
  const at = (path: J[]) => path.reduce((node, key) => node[key], root);
  const put = (path: J[], value: J) => {
    if (!path.length) root = value;
    else Object.defineProperty(at(path.slice(0, -1)), path[path.length - 1], { value, writable: true, enumerable: true, configurable: true });
  };
  for (const shard of shards)
    for (const f of shard.fragments) {
      if (f.kind === 'object') put(f.path, {});
      else if (f.kind === 'array') put(f.path, []);
      else if (f.kind === 'string') put(f.path, '');
      else if (f.kind === 'value') put(f.path, f.value);
      else if (f.kind === 'append') {
        const node = at(f.path);
        if (Array.isArray(node)) for (const item of f.value) node.push(item);
        else if (typeof node === 'string') put(f.path, node + f.value);
        else throw new Error('Invalid append');
      } else throw new Error(`Unknown fragment kind: ${f.kind}`);
    }
  return root;
}

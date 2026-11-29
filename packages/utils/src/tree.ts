import type { Recordable } from './types'

export interface TreeFieldOptions {
  /** Primary key field name (default: 'id') */
  idKey?: string
  /** Parent key field name (default: 'parentId') */
  parentIdKey?: string
  /** Children array field name (default: 'children') */
  childrenKey?: string
  /** Values treated as root parent references (default: [null, undefined, '', 0]) */
  rootParentValues?: readonly unknown[]
}

export interface ListToTreeOptions extends TreeFieldOptions {
  /** Shallow-clone input items so original records are not mutated (default: true) */
  clone?: boolean
  /** Omit children property when a node has no children (default: false) */
  pruneEmptyChildren?: boolean
}

export interface TreeToListOptions {
  /** Children array field name (default: 'children') */
  childrenKey?: string
  /** Keep children array on flattened items (default: false) */
  includeChildren?: boolean
  /** Traversal order: depth-first 'preorder' or breadth-first 'bfs' (default: 'preorder') */
  mode?: 'preorder' | 'bfs'
}

export interface FilterTreeOptions {
  /** Children array field name (default: 'children') */
  childrenKey?: string
}

export interface MapTreeOptions<K extends string = 'children'> {
  /** Source children array field name (default: 'children') */
  childrenKey?: string
  /** Target children array field name (default: same as childrenKey) */
  targetChildrenKey?: K
}

const DEFAULT_ROOT_PARENTS: readonly unknown[] = [null, undefined, '', 0]

/**
 * Convert a flat list of records with parent references into a nested tree in O(n) time.
 * Handles out-of-order rows, missing parent fallback to root, and self-reference cycle protection.
 */
export function listToTree<T extends Recordable, R extends Recordable = T & Recordable>(
  list: readonly T[],
  options: ListToTreeOptions = {},
): R[] {
  if (!Array.isArray(list) || list.length === 0) return []

  const {
    idKey = 'id',
    parentIdKey = 'parentId',
    childrenKey = 'children',
    rootParentValues = DEFAULT_ROOT_PARENTS,
    clone = true,
    pruneEmptyChildren = false,
  } = options

  const rootSet = new Set<unknown>(rootParentValues)
  const nodeMap = new Map<unknown, Recordable>()
  const nodes: Recordable[] = []

  for (const item of list) {
    const node: Recordable = clone ? { ...item } : item
    if (!pruneEmptyChildren) {
      node[childrenKey] = []
    } else if (Object.prototype.hasOwnProperty.call(node, childrenKey)) {
      delete node[childrenKey]
    }
    const id = node[idKey]
    if (id !== undefined && id !== null) {
      nodeMap.set(id, node)
    }
    nodes.push(node)
  }

  const roots: R[] = []
  for (const node of nodes) {
    const id = node[idKey]
    const parentId = node[parentIdKey]
    const isSelfRef = id !== undefined && id !== null && id === parentId

    if (isSelfRef || rootSet.has(parentId) || !nodeMap.has(parentId)) {
      roots.push(node as R)
      continue
    }

    const parent = nodeMap.get(parentId)!
    if (!Array.isArray(parent[childrenKey])) {
      parent[childrenKey] = []
    }
    ;(parent[childrenKey] as Recordable[]).push(node)
  }

  return roots
}

/**
 * Flatten a nested tree into a list with cycle protection.
 */
export function treeToList<T extends Recordable>(
  tree: readonly T[],
  options: TreeToListOptions = {},
): T[] {
  if (!Array.isArray(tree) || tree.length === 0) return []

  const { childrenKey = 'children', includeChildren = false, mode = 'preorder' } = options
  const visited = new WeakSet<object>()
  const result: T[] = []

  const formatNode = (node: T): T => {
    if (includeChildren) return { ...node }
    const copy: Recordable = { ...node }
    delete copy[childrenKey]
    return copy as T
  }

  if (mode === 'bfs') {
    const queue: T[] = [...tree]
    let head = 0
    while (head < queue.length) {
      const current = queue[head++]
      if (!current || typeof current !== 'object' || visited.has(current)) continue
      visited.add(current)
      result.push(formatNode(current))
      const children = current[childrenKey]
      if (Array.isArray(children)) {
        for (const child of children) {
          queue.push(child as T)
        }
      }
    }
    return result
  }

  const stack: T[] = []
  for (let i = tree.length - 1; i >= 0; i--) {
    stack.push(tree[i])
  }
  while (stack.length > 0) {
    const current = stack.pop()!
    if (!current || typeof current !== 'object' || visited.has(current)) continue
    visited.add(current)
    result.push(formatNode(current))
    const children = current[childrenKey]
    if (Array.isArray(children)) {
      for (let i = children.length - 1; i >= 0; i--) {
        stack.push(children[i] as T)
      }
    }
  }
  return result
}

/**
 * Immutably filter a tree, retaining nodes that match the predicate or have matching descendants.
 */
export function filterTree<T extends Recordable>(
  tree: readonly T[],
  predicate: (node: T, depth: number) => boolean,
  options: FilterTreeOptions = {},
): T[] {
  if (!Array.isArray(tree) || tree.length === 0) return []
  const { childrenKey = 'children' } = options
  const visited = new WeakSet<object>()

  const walk = (nodes: readonly T[], depth: number): T[] => {
    const out: T[] = []
    for (const node of nodes) {
      if (!node || typeof node !== 'object' || visited.has(node)) continue
      visited.add(node)

      const rawChildren = Array.isArray(node[childrenKey]) ? (node[childrenKey] as T[]) : []
      const filteredChildren = rawChildren.length > 0 ? walk(rawChildren, depth + 1) : []
      const matched = predicate(node, depth)

      if (matched || filteredChildren.length > 0) {
        const next: Recordable = { ...node }
        if (filteredChildren.length > 0) {
          next[childrenKey] = filteredChildren
        } else if (Array.isArray(node[childrenKey])) {
          next[childrenKey] = []
        }
        out.push(next as T)
      }
    }
    return out
  }

  return walk(tree, 0)
}

/**
 * Find the ancestor-to-target node path for the first node matching predicate.
 * Returns an empty array if no node matches.
 */
export function findTreePath<T extends Recordable>(
  tree: readonly T[],
  predicate: (node: T, depth: number) => boolean,
  options: FilterTreeOptions = {},
): T[] {
  if (!Array.isArray(tree) || tree.length === 0) return []
  const { childrenKey = 'children' } = options
  const visited = new WeakSet<object>()
  const path: T[] = []

  const dfs = (nodes: readonly T[], depth: number): boolean => {
    for (const node of nodes) {
      if (!node || typeof node !== 'object' || visited.has(node)) continue
      visited.add(node)
      path.push(node)

      if (predicate(node, depth)) {
        return true
      }

      const children = node[childrenKey]
      if (Array.isArray(children) && children.length > 0 && dfs(children as T[], depth + 1)) {
        return true
      }
      path.pop()
    }
    return false
  }

  return dfs(tree, 0) ? path : []
}

export type MappedTreeNode<R extends Recordable, K extends string> = R & {
  [P in K]?: MappedTreeNode<R, K>[]
}

/**
 * Recursively map tree nodes to a new structure without mutating the source tree.
 */
export function mapTree<
  T extends Recordable,
  R extends Recordable = Recordable,
  K extends string = 'children',
>(
  tree: readonly T[],
  mapper: (node: T, depth: number, parent: T | null) => R,
  options: MapTreeOptions<K> = {},
): MappedTreeNode<R, K>[] {
  if (!Array.isArray(tree) || tree.length === 0) return []
  const { childrenKey = 'children', targetChildrenKey = childrenKey as K } = options
  const visited = new WeakSet<object>()

  const walk = (nodes: readonly T[], depth: number, parent: T | null): MappedTreeNode<R, K>[] => {
    const out: MappedTreeNode<R, K>[] = []
    for (const node of nodes) {
      if (!node || typeof node !== 'object' || visited.has(node)) continue
      visited.add(node)

      const mapped = { ...mapper(node, depth, parent) } as Recordable
      const rawChildren = node[childrenKey]
      if (Array.isArray(rawChildren)) {
        mapped[targetChildrenKey] = walk(rawChildren as T[], depth + 1, node)
      }
      out.push(mapped as MappedTreeNode<R, K>)
    }
    return out
  }

  return walk(tree, 0, null)
}

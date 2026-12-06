import type { Node } from './ast';
import { BUILTIN_FUNCTIONS, CONSTANTS } from './symbols';

export interface SymbolUse {
  /** Names appearing as symbols (including bases of derivatives), constants excluded. */
  symbols: Set<string>;
  /** Names of non-builtin functions called. */
  functions: Set<string>;
}

/** Collects symbols and user-function names used by a node. `pi` and `e` are not symbols. */
export function symbolsOf(
  node: Node,
  into: SymbolUse = { symbols: new Set(), functions: new Set() },
): SymbolUse {
  switch (node.type) {
    case 'Num':
      break;
    case 'Sym':
      if (!CONSTANTS.has(node.name)) into.symbols.add(node.name);
      break;
    case 'Derivative':
      into.symbols.add(node.base);
      break;
    case 'Call':
      if (!BUILTIN_FUNCTIONS.has(node.fn)) into.functions.add(node.fn);
      node.args.forEach((a) => symbolsOf(a, into));
      break;
    case 'BinOp':
      symbolsOf(node.left, into);
      symbolsOf(node.right, into);
      break;
    case 'UnOp':
      symbolsOf(node.arg, into);
      break;
    case 'Tuple':
    case 'System':
      node.items.forEach((a) => symbolsOf(a, into));
      break;
    case 'Relation':
      node.operands.forEach((a) => symbolsOf(a, into));
      break;
  }
  return into;
}

export const dependsOn = (node: Node, name: string): boolean => symbolsOf(node).symbols.has(name);

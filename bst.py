"""
Binary Search Tree with step-by-step insertion and disk read counting.
Each node visit (comparison) counts as 1 disk read — one node per disk page.
"""

import copy

_next_bst_id = 0


def _new_bst_id():
    global _next_bst_id
    _next_bst_id += 1
    return _next_bst_id


class BSTNode:
    def __init__(self, key):
        self.key = key
        self.left = None
        self.right = None
        self.id = _new_bst_id()
        self.highlight = None  # 'compare' | 'insert'

    def to_dict(self):
        return {
            "id": self.id,
            "key": self.key,
            "highlight": self.highlight,
            "left": self.left.to_dict() if self.left else None,
            "right": self.right.to_dict() if self.right else None,
        }


class BST:
    def __init__(self):
        self.root = None

    def to_dict(self):
        return self.root.to_dict() if self.root else None

    def clone(self):
        tree = BST()
        tree.root = copy.deepcopy(self.root)
        return tree

    def _clear_highlights(self, node=None):
        if node is None:
            node = self.root
        if node is None:
            return
        node.highlight = None
        if node.left:
            self._clear_highlights(node.left)
        if node.right:
            self._clear_highlights(node.right)

    def _snap(self, steps, desc, detail="", disk_reads=0):
        steps.append({
            "tree": self.clone().to_dict(),
            "description": desc,
            "detail": detail,
            "diskReads": disk_reads,
        })

    def insert_no_steps(self, key):
        """Insert without recording steps (for building initial tree)."""
        if self.root is None:
            self.root = BSTNode(key)
            return
        node = self.root
        while True:
            if key < node.key:
                if node.left is None:
                    node.left = BSTNode(key)
                    return
                node = node.left
            else:
                if node.right is None:
                    node.right = BSTNode(key)
                    return
                node = node.right

    def insert_steps(self, key):
        """Insert with step-by-step recording and disk read counting."""
        steps = []
        disk_reads = 0

        self._clear_highlights()
        self._snap(steps, f"Insert {key}: Starting",
                   f"Insert {key} into the Binary Search Tree. Begin at root.",
                   disk_reads)

        if self.root is None:
            self.root = BSTNode(key)
            self.root.highlight = "insert"
            self._snap(steps, f"Insert {key} as root",
                       f"Tree is empty. {key} becomes the root.", disk_reads)
            self._clear_highlights()
            self._snap(steps, f"Insert {key}: Done — DISKREADS = {disk_reads}",
                       f"DISKREADS = {disk_reads}", disk_reads)
            return steps

        node = self.root
        parent = None
        direction = None

        while node is not None:
            disk_reads += 1
            if key < node.key:
                node.highlight = "compare"
                self._snap(steps, f"{key} < {node.key} → go left",
                           f"Disk read #{disk_reads}: Read node [{node.key}]. "
                           f"{key} < {node.key}, go left.",
                           disk_reads)
                self._clear_highlights()
                parent = node
                direction = "left"
                node = node.left
            else:
                node.highlight = "compare"
                self._snap(steps, f"{key} ≥ {node.key} → go right",
                           f"Disk read #{disk_reads}: Read node [{node.key}]. "
                           f"{key} ≥ {node.key}, go right.",
                           disk_reads)
                self._clear_highlights()
                parent = node
                direction = "right"
                node = node.right

        new_node = BSTNode(key)
        if direction == "left":
            parent.left = new_node
        else:
            parent.right = new_node

        new_node.highlight = "insert"
        self._snap(steps, f"Insert {key} as {direction} child of {parent.key}",
                   f"Empty slot found. {key} placed as {direction} child of {parent.key}.",
                   disk_reads)
        self._clear_highlights()
        self._snap(steps, f"Insert {key}: Done — DISKREADS = {disk_reads}",
                   f"DISKREADS = {disk_reads}", disk_reads)
        return steps


# Same values that form the initial B-Tree
INITIAL_BST_VALUES = [8, 18, 25, 5, 10, 16, 20, 30, 2, 3, 7, 9, 13, 14, 15, 17, 19, 23, 24, 29, 40]


def build_initial_bst():
    """Build the initial BST by inserting values in the given order."""
    tree = BST()
    for v in INITIAL_BST_VALUES:
        tree.insert_no_steps(v)
    return tree


def generate_bst_steps(values_to_insert=None):
    """Generate step-by-step insertion groups for the BST."""
    if values_to_insert is None:
        values_to_insert = [1, 27, 6, 26, 28, 12, 11, 10.5]
    tree = build_initial_bst()

    val_str = ", ".join(str(v) for v in values_to_insert)
    init_str = ", ".join(str(v) for v in INITIAL_BST_VALUES)
    groups = [{
        "key": None,
        "steps": [{
            "tree": tree.clone().to_dict(),
            "description": "Initial Binary Search Tree",
            "detail": f"BST built by inserting: {init_str}. "
                      f"Values to insert: {val_str}",
            "diskReads": 0,
        }],
    }]

    for val in values_to_insert:
        steps = tree.insert_steps(val)
        groups.append({"key": val, "steps": steps})

    return groups

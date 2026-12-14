import dagre from "@dagrejs/dagre";

export const NODE_WIDTH = 190;
export const NODE_HEIGHT = 88;

const getId = (value) => String(value?._id ?? value?.$oid ?? value ?? "");

export const formatFamilyValue = (value) => {
    if (!value) return "—";
    return String(value).replace(/_/g, " ").toLowerCase().replace(/\b\w/g, (char) => char.toUpperCase());
};

export const buildFamilyTreeLayout = (familyTree, selectedMemberId) => {
    const sourceNodes = Array.isArray(familyTree?.nodes) ? familyTree.nodes : [];
    const sourceEdges = Array.isArray(familyTree?.edges) ? familyTree.edges : [];

    const nodeMap = new Map();

    sourceNodes.forEach((node) => {
        const id = getId(node.id);

        if (id && !nodeMap.has(id)) {
            nodeMap.set(id, { ...node, id });
        }
    });

    const validEdges = sourceEdges
        .map((edge) => ({ ...edge, source: getId(edge.source), target: getId(edge.target) }))
        .filter((edge) => nodeMap.has(edge.source) && nodeMap.has(edge.target) && edge.source !== edge.target && ["PARENT", "MARRIAGE"].includes(edge.relationType));

    const parentEdges = validEdges.filter((edge) => edge.relationType === "PARENT");
    const marriageEdges = validEdges.filter((edge) => edge.relationType === "MARRIAGE");

    // Group spouses without losing individual nodes.
    const groups = new Map([...nodeMap.keys()].map((id) => [id, id]));

    const findGroup = (id) => {
        let root = id;
        while (groups.get(root) !== root) {
            root = groups.get(root);
        }

        return root;
    };

    const hasPath = (start, target) => {
        const adjacency = new Map();

        parentEdges.forEach((edge) => {
            const source = findGroup(edge.source);
            const destination = findGroup(edge.target);

            if (!adjacency.has(source)) {
                adjacency.set(source, []);
            }

            adjacency.get(source).push(destination);
        });

        const stack = [start];
        const visited = new Set();

        while (stack.length) {
            const current = stack.pop();
            if (current === target) return true;
            if (visited.has(current)) continue;
            visited.add(current);
            stack.push(...(adjacency.get(current) || []));
        }

        return false;
    };

    marriageEdges.forEach((edge) => {
        const source = findGroup(edge.source);
        const target = findGroup(edge.target);

        if (source === target) return;

        // Do not merge an ancestor with a descendant.
        if (hasPath(source, target) || hasPath(target, source)) {
            return;
        }

        groups.set(target, source);
    });

    const groupMembers = new Map();

    nodeMap.forEach((node, id) => {
        const groupId = findGroup(id);

        if (!groupMembers.has(groupId)) {
            groupMembers.set(groupId, []);
        }

        groupMembers.get(groupId).push(node);
    });

    const MEMBER_GAP = 45;
    const graph = new dagre.graphlib.Graph();
    graph.setDefaultEdgeLabel(() => ({}));

    graph.setGraph({
        rankdir: "TB",
        nodesep: 70,
        ranksep: 100,
        marginx: 40,
        marginy: 40,
        acyclicer: "greedy",
    });

    groupMembers.forEach((members, groupId) => {
        const width = members.length * NODE_WIDTH + Math.max(members.length - 1, 0) * MEMBER_GAP;
        graph.setNode(groupId, { width, height: NODE_HEIGHT });
    });

    parentEdges.forEach((edge) => {
        const sourceGroup = findGroup(edge.source);
        const targetGroup = findGroup(edge.target);

        if (sourceGroup !== targetGroup) {
            graph.setEdge(sourceGroup, targetGroup);
        }
    });

    dagre.layout(graph);
    const nodes = [];

    groupMembers.forEach((members, groupId) => {
        const position = graph.node(groupId);
        const groupWidth = members.length * NODE_WIDTH + Math.max(members.length - 1, 0) * MEMBER_GAP;

        members.forEach((member, index) => {
            const isHidden = Boolean(member.hidden || member.data?.hidden);
            nodes.push({
                id: member.id,
                type: "familyMember",
                position: {
                    x: position.x - groupWidth / 2 + index * (NODE_WIDTH + MEMBER_GAP),
                    y: position.y - NODE_HEIGHT / 2,
                },
                data: {
                    ...member.data,
                    isHidden,
                    isSelf: member.id === getId(familyTree?.selfMember?.id),
                },
                selected: !isHidden && member.id === selectedMemberId,
                draggable: false,
                connectable: false,
                selectable: !isHidden,
                deletable: false,
            });
        });
    });

    const positions = new Map(nodes.map((node) => [node.id, node.position]));

    const edges = validEdges.map((edge, index) => {
        const isMarriage = edge.relationType === "MARRIAGE";
        const sourcePosition = positions.get(edge.source);
        const targetPosition = positions.get(edge.target);
        const sourceOnLeft = sourcePosition.x <= targetPosition.x;

        return {
            id: `${edge.id || edge.relationType}-${index}`,
            source: edge.source,
            target: edge.target,
            sourceHandle: isMarriage ? sourceOnLeft ? "spouse-right-source" : "spouse-left-source" : "parent-source",
            targetHandle: isMarriage ? sourceOnLeft ? "spouse-left-target" : "spouse-right-target" : "child-target",
            type: isMarriage ? "straight" : "smoothstep",
            animated: false,
            selectable: false,
            deletable: false,
            style: {
                stroke: isMarriage ? "#64748b" : "#94a3b8",
                strokeWidth: isMarriage ? 2 : 1.5,
                ...(isMarriage ? { strokeDasharray: "5 4" } : {}),
            },

            data: {
                relationType: edge.relationType,
                parentType: edge.parentType,
            },
        };
    });

    return { nodes, edges };
};

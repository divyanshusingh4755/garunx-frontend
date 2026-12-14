import { useCallback, useEffect, useMemo, useRef } from "react";
import { ReactFlow, ReactFlowProvider, Background, Controls, MiniMap, useReactFlow, useNodesInitialized } from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import FamilyMemberNode from "./FamilyMemberNode";
import { buildFamilyTreeLayout, NODE_WIDTH, NODE_HEIGHT } from "./familyTreeLayout";

const nodeTypes = {
    familyMember: FamilyMemberNode,
};

const FamilyTreeGraphContent = ({ familyTree, selectedMemberId, onMemberSelect }) => {
    const { fitView, setCenter } = useReactFlow();
    const nodesInitialized = useNodesInitialized();
    const lastFocusedRef = useRef(null);
    const { nodes, edges } = useMemo(() => buildFamilyTreeLayout(familyTree, selectedMemberId,), [familyTree, selectedMemberId],);

    // Reset focus when a different graph is loaded.
    useEffect(() => {
        lastFocusedRef.current = null;
    }, [familyTree]);

    // Automatically focus on a requested family member.
    useEffect(() => {
        if (!nodesInitialized || !nodes.length) return;

        if (!selectedMemberId) {
            if (lastFocusedRef.current !== "FIT") {
                lastFocusedRef.current = "FIT";
                fitView({ padding: 0.2, duration: 400 });
            }

            return;
        }

        if (lastFocusedRef.current === selectedMemberId) {
            return;
        }

        const selectedNode = nodes.find((node) => node.id === selectedMemberId && !node.data.isHidden,);
        if (!selectedNode) {
            fitView({ padding: 0.2, duration: 400 });
            lastFocusedRef.current = selectedMemberId;
            return;
        }

        lastFocusedRef.current = selectedMemberId;

        setCenter(
            selectedNode.position.x + NODE_WIDTH / 2,
            selectedNode.position.y + NODE_HEIGHT / 2,
            { zoom: 1.1, duration: 500 },
        );
    }, [nodesInitialized, selectedMemberId, nodes, fitView, setCenter,]);

    const handleNodeClick = useCallback((_event, node) => {
        if (node.data.isHidden) return;
        onMemberSelect?.(node.id);
    }, [onMemberSelect],);

    const handlePaneClick = useCallback(() => { onMemberSelect?.(null); }, [onMemberSelect]);

    if (!nodes.length) {
        return (
            <div className="gx-form-card">
                No family members available.
            </div>
        );
    }

    return (
        <div
            style={{
                width: "100%",
                height: "650px",
                minHeight: "400px",
                border: "1px solid #e2e8f0",
                borderRadius: 8,
                overflow: "hidden",
                background: "#f8fafc",
            }}
        >
            <ReactFlow
                nodes={nodes}
                edges={edges}
                nodeTypes={nodeTypes}
                onNodeClick={handleNodeClick}
                onPaneClick={handlePaneClick}
                nodesDraggable={false}
                nodesConnectable={false}
                edgesReconnectable={false}
                elementsSelectable={true}
                deleteKeyCode={null}
                multiSelectionKeyCode={null}
                selectionKeyCode={null}
                panOnDrag={true}
                zoomOnScroll={true}
                zoomOnPinch={true}
                zoomOnDoubleClick={false}
                minZoom={0.1}
                maxZoom={2}
                fitView
                fitViewOptions={{ padding: 0.2 }}
            >
                <Background gap={18} size={1} color="#cbd5e1" />
                <Controls showInteractive={false} position="bottom-left" />
                <MiniMap
                    pannable
                    zoomable
                    position="bottom-right"
                    nodeColor={(node) => {
                        if (node.data.isHidden) {
                            return "#e2e8f0";
                        }
                        if (node.selected || node.data.isSelf) {
                            return "#1089cb";
                        }
                        return "#94a3b8";
                    }}
                />
            </ReactFlow>
        </div>
    );
};

const FamilyTreeGraph = (props) => {
    return (
        <ReactFlowProvider>
            <FamilyTreeGraphContent {...props} />
        </ReactFlowProvider>
    );
};

export default FamilyTreeGraph;

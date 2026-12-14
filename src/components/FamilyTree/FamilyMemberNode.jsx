import { memo } from "react";
import { Handle, Position } from "@xyflow/react";
import { UserRound } from "lucide-react";
import { NODE_WIDTH, NODE_HEIGHT, formatFamilyValue } from "./familyTreeLayout";

const hiddenHandleStyle = {
    opacity: 0,
    pointerEvents: "none",
};

const FamilyMemberNode = ({ data, selected }) => {
    const isHidden = Boolean(data.isHidden);
    const isFemale = String(data.gender || "").toLowerCase() === "female";
    const isDeceased = data.lifeStatus === "DECEASED";
    const isHighlighted = selected || data.isSelf;

    return (
        <div
            style={{
                width: NODE_WIDTH,
                height: NODE_HEIGHT,
                boxSizing: "border-box",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                background: isHidden ? "transparent" : "#ffffff",
                border: isHidden ? "none" : `2px solid ${isHighlighted ? "#1089cb" : "#e2e8f0"}`,
                borderRadius: 8,
                padding: isHidden ? 0 : 12,
                boxShadow: isHidden ? "none" : "0 2px 6px rgba(0,0,0,0.05)",
                cursor: isHidden ? "default" : "pointer",
            }}
        >
            {/* Parent connection entering this member */}
            <Handle
                type="target"
                position={Position.Top}
                id="child-target"
                isConnectable={false}
                style={hiddenHandleStyle}
            />

            {/* Connection to children */}
            <Handle
                type="source"
                position={Position.Bottom}
                id="parent-source"
                isConnectable={false}
                style={hiddenHandleStyle}
            />

            {/* Marriage handles */}
            <Handle
                type="source"
                position={Position.Left}
                id="spouse-left-source"
                isConnectable={false}
                style={hiddenHandleStyle}
            />

            <Handle
                type="target"
                position={Position.Left}
                id="spouse-left-target"
                isConnectable={false}
                style={hiddenHandleStyle}
            />

            <Handle
                type="source"
                position={Position.Right}
                id="spouse-right-source"
                isConnectable={false}
                style={hiddenHandleStyle}
            />

            <Handle
                type="target"
                position={Position.Right}
                id="spouse-right-target"
                isConnectable={false}
                style={hiddenHandleStyle}
            />

            {isHidden ? (
                // Anonymous structural connector.
                <div
                    title="Hidden structural connector"
                    style={{
                        width: 8,
                        height: 8,
                        borderRadius: "50%",
                        background: "#94a3b8",
                    }}
                />
            ) : (
                <div
                    style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 10,
                        width: "100%",
                    }}
                >
                    {/* Member Avatar */}
                    <div
                        style={{
                            width: 40,
                            height: 40,
                            flexShrink: 0,
                            borderRadius: "50%",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            background: isFemale ? "#fce7f3" : "#e0edff",
                            color: isFemale ? "#be5c91" : "#4676b5",
                            overflow: "hidden",
                        }}
                    >
                        <UserRound size={22} />
                    </div>

                    {/* Member Information */}
                    <div style={{ minWidth: 0, flex: 1 }}>
                        <div
                            title={data.fullName || ""}
                            style={{
                                color: "#1e293b",
                                fontSize: 13,
                                fontWeight: 600,
                                overflow: "hidden",
                                textOverflow: "ellipsis",
                                whiteSpace: "nowrap",
                            }}
                        >
                            {data.fullName || "Unnamed Member"}
                        </div>

                        <div
                            style={{
                                color: "#64748b",
                                fontSize: 11,
                                marginTop: 4,
                            }}
                        >
                            {formatFamilyValue(data.relation)}
                        </div>

                        {isDeceased && (
                            <div
                                style={{
                                    color: "#64748b",
                                    fontSize: 10,
                                    marginTop: 3,
                                }}
                            >
                                Deceased
                            </div>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
};

export default memo(FamilyMemberNode);

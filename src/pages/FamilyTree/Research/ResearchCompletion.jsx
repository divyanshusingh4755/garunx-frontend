import { usePermission } from "../../../hooks/usePermission";
import React, { useState } from "react";
import { UserPlus, CheckCircle2, Loader2 } from "lucide-react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "react-hot-toast";
import { addResearchedFamilyMember, completeFamilyResearchRequest } from "../../../services/familyResearchServices";
import { FAMILY_RELATIONS, RELATIONSHIP_GENDER_MAP, MEMBER_LIFE_STATUSES } from "./researchConstants";
import { formatStatus, getEntityId, getEntityName } from "./researchUtils";

const isMongoId = (value) => /^[a-fA-F0-9]{24}$/.test(value || "");
const readSavedMember = (key) => {
    try {
        return JSON.parse(sessionStorage.getItem(key));
    } catch {
        return null;
    }
};

const getErrorMessage = (error, fallback) => error?.response?.data?.message || error?.message || fallback;

const ResearchCompletion = ({ request, requestId, operationLockRef }) => {
    const { canAccess } = usePermission();
    const queryClient = useQueryClient();
    const treeOwnerId = getEntityId(request.treeOwnerId);
    const relatedToMemberId = getEntityId(request.relatedToMemberId);
    const relationshipToMember = request.relationshipToMember;
    const gender = RELATIONSHIP_GENDER_MAP[relationshipToMember];
    const storageKey = `familyResearchResult:${treeOwnerId}:${requestId}`;

    // --- Recover previously created member ---
    const [createdMember, setCreatedMember] = useState(() => readSavedMember(storageKey));

    const [creationUncertain, setCreationUncertain] = useState(() => {
        try {
            return (
                sessionStorage.getItem(`${storageKey}:pending`) === "true");
        } catch {
            return false;
        }
    });

    const [existingMemberId, setExistingMemberId] = useState("");
    const [adminNotes, setAdminNotes] = useState("");
    const [formData, setFormData] = useState({
        fullName: "",
        relation: "",
        dob: "",
        lifeStatus: "",
        dateOfDeath: "",
        nativeVillage: "",
        state: "",
        district: "",
        notes: "",
    });

    const canComplete = canAccess("family_research.update") && request.status === "IN_PROGRESS" && request.payment?.status === "PAID" && Boolean(request.payment?.providerPaymentId) && Boolean(request.payment?.paidAt) && request.refund == null;
    const canCreate = canComplete && canAccess("family_tree.create_any") && isMongoId(treeOwnerId) && isMongoId(relatedToMemberId) && request.relatedToMemberId?.isDeleted === false && Boolean(gender);
    const resultMemberId = getEntityId(createdMember) || existingMemberId.trim();

    // --- Form Handler ---
    const handleChange = (field, value) => {
        setFormData((previous) => ({
            ...previous,
            [field]: value,
            ...(field === "lifeStatus" && value === "ALIVE" ? { dateOfDeath: "" } : {}),
        }));
    };

    // --- 1. Add Family Member ---
    const addMemberMutation = useMutation({
        mutationFn: (payload) => addResearchedFamilyMember(treeOwnerId, payload),
        retry: false,

        onSuccess: async (response) => {
            const member = response?.familyMember;
            const memberId = getEntityId(member);

            if (!response?.success || !isMongoId(memberId)) {
                setCreationUncertain(true);
                toast.error("Unable to confirm the created member ID. Verify the family tree before continuing.");
                return;
            }
            setCreatedMember(member);

            try {
                sessionStorage.removeItem(storageKey);
                sessionStorage.removeItem(`${storageKey}:pending`);
            } catch {
                toast.error("Member created, but recovery information could not be saved in this browser.");
            }

            setCreationUncertain(false);

            toast.success("Family member added and research completed");
            await Promise.all([
                queryClient.invalidateQueries({ queryKey: ["familyResearchRequest", requestId] }),
                queryClient.invalidateQueries({ queryKey: ["familyResearchRequests"] }),
            ]);
        },

        onError: (error) => {
            // Do not automatically repeat a creation request. A network failure may occur after the member has already been created on the server.
            setCreationUncertain(true);
            toast.error(
                getErrorMessage(error, "Failed to confirm family member creation"),
            );
        },

        onSettled: () => {
            operationLockRef.current = false;
        },
    });

    // --- 2. Complete Research ---
    const completeMutation = useMutation({
        mutationFn: (payload) => completeFamilyResearchRequest(requestId, payload),
        retry: false,
        onSuccess: async (response) => {
            if (!response?.success || response?.data?.status !== "COMPLETED") {
                toast.error("Completion could not be confirmed. Refresh the request before retrying.");
                return;
            }

            try {
                sessionStorage.removeItem(storageKey);
                sessionStorage.removeItem(`${storageKey}:pending`);
            } catch {
                // Research has already been completed.
            }

            toast.success(response.message || "Research completed successfully");

            await Promise.all([
                queryClient.invalidateQueries({ queryKey: ["familyResearchRequest", requestId,] }),
                queryClient.invalidateQueries({ queryKey: ["familyResearchRequests"] }),
            ]);
        },

        onError: (error) => {
            toast.error(
                getErrorMessage(error, "Failed to complete research"),
            );
            // Keep the result member ID for retry.
        },

        onSettled: () => {
            operationLockRef.current = false;
        },
    });

    const isBusy = addMemberMutation.isPending || completeMutation.isPending;

    // --- Add Member Submit Handler ---
    const handleAddMember = (event) => {
        event.preventDefault();

        if (operationLockRef.current || isBusy || !canCreate || createdMember || creationUncertain || existingMemberId.trim()) {
            return;
        }

        const fullName = formData.fullName.trim();
        if (fullName.length < 2 || fullName.length > 120) {
            toast.error("Full name must be between 2 and 120 characters");
            return;
        }

        if (!FAMILY_RELATIONS.includes(formData.relation)) {
            toast.error("Please select a valid relation");
            return;
        }

        if (!MEMBER_LIFE_STATUSES.includes(formData.lifeStatus)) {
            toast.error("Please select the life status");
            return;
        }

        const today = new Date().toISOString().split("T")[0];
        if (formData.dob && formData.dob > today) {
            toast.error("Date of birth cannot be in the future");
            return;
        }

        if (formData.dateOfDeath && formData.dateOfDeath > today) {
            toast.error("Date of death cannot be in the future");
            return;
        }

        if (formData.dob && formData.dateOfDeath && formData.dateOfDeath < formData.dob) {
            toast.error("Date of death cannot be before date of birth");
            return;
        }

        const payload = {
            researchRequestId: requestId,
            researchAdminNotes: adminNotes.trim(),
            fullName,
            relation: formData.relation,
            gender,
            relatedToMemberId,
            relationshipToMember,
            lifeStatus: formData.lifeStatus,
        };

        if (formData.dob) {
            payload.dob = formData.dob;
        }

        if (formData.lifeStatus === "DECEASED" && formData.dateOfDeath) {
            payload.dateOfDeath = formData.dateOfDeath;
        }

        ["nativeVillage", "state", "district", "notes",].forEach((field) => {
            const value = formData[field].trim();
            if (value) {
                payload[field] = value;
            }
        });

        const confirmed = window.confirm(`Add ${fullName} to the family tree of ${getEntityName(request.treeOwnerId)}?`);
        if (!confirmed) return;

        // Member creation and completion are now atomic on the server.

        operationLockRef.current = true;
        addMemberMutation.mutate(payload);
    };

    // --- Complete Research Submit Handler ---
    const handleComplete = (event) => {
        event.preventDefault();

        if (operationLockRef.current || isBusy || !canComplete) {
            return;
        }

        if (!isMongoId(resultMemberId)) {
            toast.error("A valid researched member ID is required");
            return;
        }

        if (resultMemberId === relatedToMemberId) {
            toast.error("The result member cannot be the original related member");
            return;
        }

        if (adminNotes.trim().length > 5000) {
            toast.error("Admin notes cannot exceed 5000 characters");
            return;
        }

        const confirmed = window.confirm("Are you sure you want to complete this research request?");
        if (!confirmed) return;

        operationLockRef.current = true;
        completeMutation.mutate({ resultMemberId, adminNotes: adminNotes.trim() || null });
    };

    if (!canComplete) {
        return null;
    }

    return (
        <>
            {/* --- Add Researched Member --- */}
            {!createdMember && !creationUncertain && canCreate && (
                <form className="gx-form-card" onSubmit={handleAddMember}                >
                    <div className="gx-section-header">
                        <UserPlus size={18} />
                        <span>Add Researched Family Member</span>
                    </div>

                    <div className="gx-input-grid">
                        {/* Tree Owner */}
                        <div className="gx-input-group">
                            <label className="gx-label">
                                Tree Owner
                            </label>

                            <input
                                className="gx-input gx-input-read"
                                value={getEntityName(request.treeOwnerId)}
                                readOnly
                            />
                        </div>

                        {/* Related Member */}
                        <div className="gx-input-group">
                            <label className="gx-label">
                                Related Family Member
                            </label>

                            <input
                                className="gx-input gx-input-read"
                                value={getEntityName(request.relatedToMemberId)}
                                readOnly
                            />
                        </div>

                        {/* Requested Relationship */}
                        <div className="gx-input-group">
                            <label className="gx-label">
                                Requested Relationship
                            </label>

                            <input
                                className="gx-input gx-input-read"
                                value={formatStatus(relationshipToMember)}
                                readOnly
                            />
                        </div>

                        {/* Full Name */}
                        <div className="gx-input-group">
                            <label
                                className="gx-label"
                                htmlFor="researchMemberName"
                            >
                                Full Name *
                            </label>

                            <input
                                id="researchMemberName"
                                className="gx-input"
                                value={formData.fullName}
                                onChange={(e) => handleChange("fullName", e.target.value)}
                                placeholder="Enter full name"
                                minLength={2}
                                maxLength={120}
                                required
                                disabled={isBusy}
                            />
                        </div>

                        {/* Relation */}
                        <div className="gx-input-group">
                            <label
                                className="gx-label"
                                htmlFor="researchMemberRelation"
                            >
                                Relation To Tree Owner *
                            </label>

                            <select
                                id="researchMemberRelation"
                                className="gx-select"
                                value={formData.relation}
                                onChange={(e) => handleChange("relation", e.target.value)}
                                required
                                disabled={isBusy}
                            >
                                <option value="">
                                    Select relation
                                </option>

                                {FAMILY_RELATIONS.map((relation) => (
                                    <option
                                        key={relation}
                                        value={relation}
                                    >
                                        {formatStatus(relation)}
                                    </option>
                                ))}
                            </select>
                        </div>

                        {/* Gender */}
                        <div className="gx-input-group">
                            <label className="gx-label">
                                Gender
                            </label>

                            <input
                                className="gx-input gx-input-read"
                                value={gender || ""}
                                readOnly
                            />
                        </div>

                        {/* Date of Birth */}
                        <div className="gx-input-group">
                            <label className="gx-label">
                                Date of Birth
                            </label>

                            <input
                                type="date"
                                className="gx-input"
                                value={formData.dob}
                                onChange={(e) => handleChange("dob", e.target.value)}
                                disabled={isBusy}
                            />
                        </div>

                        {/* Life Status */}
                        <div className="gx-input-group">
                            <label className="gx-label">
                                Life Status *
                            </label>

                            <select
                                className="gx-select"
                                value={formData.lifeStatus}
                                onChange={(e) => handleChange("lifeStatus", e.target.value)}
                                required
                                disabled={isBusy}
                            >
                                <option value="">
                                    Select life status
                                </option>

                                {MEMBER_LIFE_STATUSES.map(
                                    (status) => (
                                        <option
                                            key={status}
                                            value={status}
                                        >
                                            {formatStatus(status)}
                                        </option>
                                    ),
                                )}
                            </select>
                        </div>

                        {/* Date of Death */}
                        {formData.lifeStatus === "DECEASED" && (
                            <div className="gx-input-group">
                                <label className="gx-label">
                                    Date of Death
                                </label>

                                <input
                                    type="date"
                                    className="gx-input"
                                    value={formData.dateOfDeath}
                                    onChange={(e) => handleChange("dateOfDeath", e.target.value)}
                                    disabled={isBusy}
                                />
                            </div>
                        )}

                        {/* Location Fields */}
                        {[
                            {
                                key: "nativeVillage",
                                label: "Native Village",
                            },
                            {
                                key: "state",
                                label: "State",
                            },
                            {
                                key: "district",
                                label: "District",
                            },
                        ].map((field) => (
                            <div
                                key={field.key}
                                className="gx-input-group"
                            >
                                <label className="gx-label">
                                    {field.label}
                                </label>

                                <input
                                    className="gx-input"
                                    value={formData[field.key]}
                                    onChange={(e) => handleChange(field.key, e.target.value)}
                                    maxLength={120}
                                    disabled={isBusy}
                                />
                            </div>
                        ))}
                    </div>

                    {/* Member Notes */}
                    <div className="gx-input-group">
                        <label className="gx-label">
                            Family Member Notes
                        </label>

                        <textarea
                            className="gx-textarea"
                            rows={3}
                            value={formData.notes}
                            onChange={(e) => handleChange("notes", e.target.value)}
                            maxLength={1000}
                            disabled={isBusy}
                        />
                    </div>

                    <div className="gx-form-actions">
                        <button
                            type="submit"
                            className="gx-btn-primary"
                            disabled={isBusy || Boolean(existingMemberId.trim())}
                        >
                            {addMemberMutation.isPending ? (
                                <>
                                    <Loader2
                                        size={16}
                                        className="gx-spin"
                                    />
                                    Completing Research...
                                </>
                            ) : (
                                <>
                                    <UserPlus size={16} />
                                    Add Member & Complete Research
                                </>
                            )}
                        </button>
                    </div>
                </form>
            )}

            {/* --- Member Creation Recovery --- */}
            {creationUncertain && !createdMember && (
                <div className="gx-form-card">
                    <div className="gx-section-header">
                        <span>Verify Family Member Creation</span>
                    </div>

                    <p>
                        The previous member creation could not be confirmed. Check the family tree before attempting to create another member.
                    </p>

                    <p>
                        If the member already exists, enter its ID in the completion section below.
                    </p>

                    <div className="gx-form-actions">
                        <button
                            type="button"
                            className="gx-btn-secondary"
                            disabled={isBusy}
                            onClick={() => {
                                if (!canAccess("family_research.update")) return;
                                const confirmed = window.confirm("Have you verified that the researched member was not created?");
                                if (!confirmed) return;

                                try {
                                    sessionStorage.removeItem(`${storageKey}:pending`);
                                    setCreationUncertain(false);
                                } catch {
                                    toast.error("Unable to reset recovery state");
                                }
                            }}
                        >
                            Verified — Retry Member Creation
                        </button>
                    </div>
                </div>
            )}

            {/* --- Complete Research --- */}
            <form
                className="gx-form-card"
                onSubmit={handleComplete}
            >
                <div className="gx-section-header">
                    <CheckCircle2 size={18} />
                    <span>Complete Research</span>
                </div>

                {createdMember ? (
                    <>
                        <div className="gx-input-group">
                            <label className="gx-label">
                                Researched Family Member
                            </label>

                            <input
                                className="gx-input gx-input-read"
                                value={getEntityName(createdMember)}
                                readOnly
                            />
                        </div>

                        <div className="gx-input-group">
                            <label className="gx-label">
                                Result Member ID
                            </label>

                            <input
                                className="gx-input gx-input-read"
                                value={getEntityId(createdMember) || ""}
                                readOnly
                            />
                        </div>
                    </>
                ) : (
                    <div className="gx-input-group">
                        <label className="gx-label">
                            Existing Result Member ID
                        </label>

                        <input
                            className="gx-input"
                            value={existingMemberId}
                            onChange={(e) => setExistingMemberId(e.target.value)}
                            placeholder="Enter researched member ID"
                            maxLength={24}
                            disabled={isBusy}
                            required
                        />

                        <p>
                            Use this only if the researched family
                            member has already been added to the
                            correct family tree.
                        </p>
                    </div>
                )}

                <div className="gx-input-group">
                    <label className="gx-label">
                        Admin Notes
                    </label>

                    <textarea
                        className="gx-textarea"
                        rows={4}
                        value={adminNotes}
                        onChange={(e) => setAdminNotes(e.target.value)}
                        placeholder="Enter research completion notes"
                        maxLength={5000}
                        disabled={isBusy}
                    />
                </div>

                <div className="gx-form-actions">
                    <button
                        type="submit"
                        className="gx-btn-primary"
                        disabled={isBusy || !isMongoId(resultMemberId)}
                    >
                        {completeMutation.isPending ? (
                            <>
                                <Loader2
                                    size={16}
                                    className="gx-spin"
                                />
                                Completing Research...
                            </>
                        ) : (
                            <>
                                <CheckCircle2 size={16} />
                                Complete Research
                            </>
                        )}
                    </button>
                </div>
            </form>
        </>
    );
};

export default ResearchCompletion;

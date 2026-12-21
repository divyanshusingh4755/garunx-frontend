import { usePermission } from "../../../hooks/usePermission";

import React, { useState } from "react";
import { XCircle, Loader2 } from "lucide-react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "react-hot-toast";
import { cancelFamilyResearchRequest } from "../../../services/familyResearchServices";
import { formatAmount, getEntityId } from "./researchUtils";

const ResearchCancellation = ({ request, requestId, operationLockRef }) => {
    const { canAccess } = usePermission();
    const queryClient = useQueryClient();
    const [showForm, setShowForm] = useState(false);
    const [reason, setReason] = useState("");
    const [cancellationConfirmed, setCancellationConfirmed] = useState(false);
    const isPaid = request.payment?.status === "PAID";
    const isUnpaidRequest = request.status === "PENDING_PAYMENT" && ["PENDING", "FAILED"].includes(request.payment?.status);
    const isPaidRequest = request.status === "IN_PROGRESS" && isPaid && Boolean(request.payment?.orderId) && Boolean(request.payment?.providerPaymentId) && Boolean(request.payment?.paidAt) && request.refund == null && request.resultMemberId == null;
    const canCancel = canAccess("family_research.update") && (isUnpaidRequest || isPaidRequest);

    // --- Refresh research data ---
    const refreshResearchQueries = async () => {
        await Promise.all([
            queryClient.invalidateQueries({ queryKey: ["familyResearchRequest", requestId,] }),
            queryClient.invalidateQueries({ queryKey: ["familyResearchRequests"] }),
            queryClient.invalidateQueries({ queryKey: ["familyResearchRefunds"] }),
        ]);
    };

    // --- Cancellation Mutation ---
    const cancelMutation = useMutation({
        mutationFn: (payload) => cancelFamilyResearchRequest(requestId, payload),
        retry: false,
        onSuccess: async (response) => {
            const result = response?.data;
            if (!response?.success || result?.status !== "CANCELLED") {
                toast.error("Cancellation could not be confirmed. Please refresh the request.");
                await refreshResearchQueries();
                return;
            }

            setCancellationConfirmed(true);
            setShowForm(false);
            setReason("");

            toast.success(response.message || (result.paymentStatus === "REFUND_PENDING" ? "Research cancelled and refund request raised successfully" : "Research request cancelled successfully"));
            await refreshResearchQueries();
        },

        onError: async (error) => {
            toast.error(error?.response?.data?.message || error?.message || "Failed to cancel research request");

            // Payment or research status may have changed while cancellation was attempted.
            await refreshResearchQueries();
        },

        onSettled: () => {
            operationLockRef.current = false;
        },
    });

    // --- Cancel Research Handler ---
    const handleCancelResearch = (event) => {
        event.preventDefault();

        if (operationLockRef.current || cancelMutation.isPending || cancellationConfirmed || !canCancel) {
            return;
        }

        const cancellationReason = reason.trim();
        if (!cancellationReason) {
            toast.error("Cancellation reason is required");
            return;
        }

        if (cancellationReason.length > 1000) {
            toast.error("Cancellation reason cannot exceed 1000 characters");
            return;
        }

        if (!/^[a-fA-F0-9]{24}$/.test(requestId || "")) {
            toast.error("Invalid research request ID");
            return;
        }

        // --- Check Phase 6 member creation state ---
        const treeOwnerId = getEntityId(request.treeOwnerId);
        const storageKey = `familyResearchResult:${treeOwnerId}:${requestId}`;

        try {
            const savedMember = sessionStorage.getItem(storageKey);
            const pendingCreation = sessionStorage.getItem(`${storageKey}:pending`);
            if (savedMember || pendingCreation) {
                toast.error(savedMember ? "A previously created member must be linked using Complete Research before cancellation." : "Previous member creation is unresolved. Check the family tree and use Verified — Retry Member Creation to clear the old recovery marker if no member exists.", { id: `research-recovery-${requestId}` });
                return;
            }
        } catch {
            toast.error("Unable to verify member creation recovery state.");
            return;
        }

        const confirmationMessage = isPaid
            ? `Cancel this research request and raise a refund request for ${formatAmount(request.amount, request.currency)}
            ? The refund will require separate processing.`
            : "Cancel this research request? The backend will verify whether any payment has been received.";

        const confirmed = window.confirm(confirmationMessage);
        if (!confirmed) return;
        operationLockRef.current = true;
        cancelMutation.mutate({ reason: cancellationReason });
    };

    // --- Reset Cancellation Form ---
    const handleCloseForm = () => {
        if (cancelMutation.isPending) return;
        setShowForm(false);
        setReason("");
    };

    // Completed or cancelled requests must not display cancellation actions.
    if (!canCancel || cancellationConfirmed) {
        return null;
    }

    return (
        <div className="gx-form-card">
            <div className="gx-section-header">
                <XCircle size={18} />
                <span>Research Cancellation</span>
            </div>

            {!showForm ? (
                <>
                    <p>
                        Cancel this request if the requested family member information cannot be verified or the research cannot be completed.
                    </p>

                    <div className="gx-form-actions">
                        <button
                            type="button"
                            className="gx-btn-secondary"
                            onClick={() => setShowForm(true)}
                            disabled={cancelMutation.isPending}
                        >
                            <XCircle size={16} />
                            Cancel Research
                        </button>
                    </div>
                </>
            ) : (
                <form onSubmit={handleCancelResearch}>
                    {isPaid ? (
                        <p>
                            Cancelling this paid research request
                            will raise a refund request for{" "}
                            <strong>
                                {formatAmount(request.amount, request.currency)}
                            </strong>
                            . The customer's wallet will not be credited until the refund is processed separately.
                        </p>
                    ) : (
                        <p>
                            The backend will verify the payment status before cancellation. If payment has already been received, a refund request will be raised.
                        </p>
                    )}

                    <div className="gx-input-group">
                        <label
                            className="gx-label"
                            htmlFor="researchCancellationReason"
                        >
                            Cancellation Reason *
                        </label>

                        <textarea
                            id="researchCancellationReason"
                            className="gx-textarea"
                            rows={4}
                            value={reason}
                            onChange={(event) => setReason(event.target.value)}
                            placeholder="Enter the reason for cancelling this research request"
                            maxLength={1000}
                            required
                            disabled={cancelMutation.isPending}
                        />

                        <small>
                            {reason.length}/1000 characters
                        </small>
                    </div>

                    <div className="gx-form-actions">
                        <button
                            type="button"
                            className="gx-btn-secondary"
                            onClick={handleCloseForm}
                            disabled={cancelMutation.isPending}
                        >
                            Back
                        </button>

                        <button
                            type="submit"
                            className="gx-btn-primary"
                            disabled={cancelMutation.isPending || !reason.trim()}
                        >
                            {cancelMutation.isPending ? (
                                <>
                                    <Loader2 size={16} className="gx-spin" />
                                    Cancelling...
                                </>
                            ) : (
                                <>
                                    <XCircle size={16} />
                                    Confirm Cancellation
                                </>
                            )}
                        </button>
                    </div>
                </form>
            )}
        </div>
    );
};

export default ResearchCancellation;

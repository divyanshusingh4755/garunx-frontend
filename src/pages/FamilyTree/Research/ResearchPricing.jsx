import { usePermission } from "../../../hooks/usePermission";
import React, { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { IndianRupee, Save, Loader2 } from "lucide-react";
import { toast } from "react-hot-toast";
import { fetchFamilyResearchPricing, updateFamilyResearchPricing } from "../../../services/familyResearchServices";
import Loader from "../../../components/UI/Loader/Loader";
import commonStyles from "../../../styles/manageLayout.module.css";

const PRICING_QUERY_KEY = ["familyResearchPricing"];

const ResearchPricing = () => {
    const { canAccess } = usePermission();

    const canRead = canAccess(
        "family_research.pricing_read"
    );

    const canUpdate =
        canRead &&
        canAccess(
            "family_research.pricing_update"
        );
    const queryClient = useQueryClient();
    // Local form changes
    const [draft, setDraft] = useState(null);

    // 1. Fetch existing research configuration
    const {
        data: pricingResponse,
        isLoading,
        isError,
        error,
        refetch,
        isFetching,
    } = useQuery({
        queryKey: PRICING_QUERY_KEY,
        queryFn: fetchFamilyResearchPricing,
        enabled: canRead,
        retry: false,
    });

    const pricing = pricingResponse?.data;

    // Use backend values until the admin edits the form
    const formData = draft ?? {
        pricePerMember: pricing?.pricePerMember != null ? String(pricing.pricePerMember) : "",
        isActive: pricing?.isActive ?? false,
    };

    // 2. Update research configuration
    const updateMutation = useMutation({
        mutationFn: (payload) => {
            if (!canUpdate) {
                throw new Error("Access denied");
            }

            return updateFamilyResearchPricing(
                payload
            );
        },
        onSuccess: (response) => {
            queryClient.setQueryData(PRICING_QUERY_KEY, response);
            setDraft(null);
            toast.success(response?.message || "Research pricing updated successfully");
            queryClient.invalidateQueries({ queryKey: PRICING_QUERY_KEY });
        },

        onError: (err) => {
            toast.error(err.response?.data?.message || err.message || "Failed to update research pricing");
        },
    });

    // 3. Handle form changes
    const handleChange = (field, value) => {
        if (!canUpdate) return;
        setDraft((previous) => ({ ...(previous ?? formData), [field]: value }));
    };

    // 4. Validate and submit
    const handleSubmit = (e) => {
        e.preventDefault();

        if (!canUpdate || updateMutation.isPending || !pricing) {
            return;
        }

        const price = Number(formData.pricePerMember);

        if (formData.pricePerMember.trim() === "" || !Number.isFinite(price) || price < 1) {
            toast.error("Research price must be at least ₹1");
            return;
        }

        if (Math.abs(price * 100 - Math.round(price * 100)) >= 0.000001) {
            toast.error("Research price can have a maximum of two decimal places");
            return;
        }

        updateMutation.mutate({ pricePerMember: price, isActive: formData.isActive });
    };

    // 5. Reset unsaved changes
    const handleReset = () => {
        setDraft(null);
    };

    const hasChanges = formData.pricePerMember !== String(pricing?.pricePerMember ?? "") || formData.isActive !== (pricing?.isActive ?? false);

    if (!canRead) {
        return (
            <div className={commonStyles.pageContainer}>
                <p>
                    You do not have permission to view
                    research pricing.
                </p>
            </div>
        );
    }

    return (
        <div className={commonStyles.pageContainer}>
            <div className={commonStyles.header}>
                <h1 className={commonStyles.title}>
                    Research Pricing
                </h1>
            </div>

            {isLoading ? (
                <Loader
                    fullPage={true}
                    text="Loading research pricing..."
                />
            ) : isError || !pricing ? (
                <div className="gx-form-card">
                    <p>
                        {error?.response?.data?.message || error?.message || "Failed to load research pricing"}
                    </p>

                    <button
                        type="button"
                        className="gx-btn-secondary"
                        onClick={() => {
                            if (canRead) {
                                refetch();
                            }
                        }}
                        disabled={!canRead || isFetching}
                    >
                        {isFetching ? "Loading..." : "Retry"}
                    </button>
                </div>
            ) : (
                <form
                    className="gx-form-container"
                    onSubmit={handleSubmit}
                >
                    <div className="gx-form-card">
                        <div className="gx-section-header">
                            <IndianRupee size={18} />
                            <span>Research Configuration</span>
                        </div>

                        <div className="gx-input-grid">
                            {/* Research price */}
                            <div className="gx-input-group">
                                <label
                                    className="gx-label"
                                    htmlFor="pricePerMember"
                                >
                                    Price Per Member (
                                    {pricing.currency || "INR"})
                                </label>

                                <input
                                    id="pricePerMember"
                                    type="number"
                                    className="gx-input"
                                    value={formData.pricePerMember}
                                    onChange={(e) => handleChange("pricePerMember", e.target.value)
                                    }
                                    placeholder="Enter research price"
                                    min="1"
                                    step="0.01"
                                    required
                                    disabled={!canUpdate || updateMutation.isPending}
                                />
                            </div>

                            {/* Research feature status */}
                            <div className="gx-input-group">
                                <label
                                    className="gx-label"
                                    htmlFor="researchStatus"
                                >
                                    Research Status
                                </label>

                                <select
                                    id="researchStatus"
                                    className="gx-select"
                                    value={formData.isActive ? "ACTIVE" : "INACTIVE"}
                                    onChange={(e) => handleChange("isActive", e.target.value === "ACTIVE")
                                    }
                                    disabled={!canUpdate || updateMutation.isPending}
                                >
                                    <option value="ACTIVE">
                                        Active
                                    </option>

                                    <option value="INACTIVE">
                                        Inactive
                                    </option>
                                </select>
                            </div>
                        </div>

                        <p>
                            The research fee applies only to requests for unknown family members. Existing family tree functionality remains free.
                        </p>

                        {canUpdate && <div className="gx-form-actions">
                            <button
                                type="button"
                                className="gx-btn-secondary"
                                onClick={handleReset}
                                disabled={updateMutation.isPending || !hasChanges}
                            >
                                Reset
                            </button>

                            <button
                                type="submit"
                                className="gx-btn-primary"
                                disabled={updateMutation.isPending || !hasChanges}
                            >
                                {updateMutation.isPending ? (
                                    <>
                                        <Loader2
                                            size={16}
                                            className="gx-spin"
                                        />
                                        Saving...
                                    </>
                                ) : (
                                    <>
                                        <Save size={16} />
                                        Save Changes
                                    </>
                                )}
                            </button>
                        </div>}
                    </div>
                </form>
            )}
        </div>
    );
};

export default ResearchPricing;
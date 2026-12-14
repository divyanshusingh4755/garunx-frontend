
import { RefreshCw } from "lucide-react";
import Loader from "../../../../components/UI/Loader/Loader";
import commonStyles from "../../../../styles/manageLayout.module.css";

const FamilyTreeTabState = ({ query, children, loadingText = "Loading..." }) => {
    if (query.isLoading) {
        return <Loader text={loadingText} />;
    }

    if (query.isError) {
        return (
            <div className="gx-form-card">
                <p>
                    {query.error?.response?.data?.message || query.error?.message || "Unable to load information."}
                </p>

                <button
                    type="button"
                    className={commonStyles.secondaryBtn}
                    disabled={query.isFetching}
                    onClick={() => query.refetch()}
                >
                    <RefreshCw size={16} />
                    Retry
                </button>
            </div>
        );
    }

    return children;
};

export default FamilyTreeTabState;

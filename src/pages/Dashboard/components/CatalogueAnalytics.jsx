import React, { useState } from "react";

import {
  Package,
  Layers,
  MapPin,
  Map,
  Building2,
  Briefcase,
  BarChart3,
  Users,
  AlertCircle,
} from "lucide-react";

import styles from "../dashboard.module.css";
import shell from "../dashboardShell.module.css";

const numberFormatter = new Intl.NumberFormat("en-IN");

const formatNumber = (value) => {
  return typeof value === "number" && Number.isFinite(value) ? numberFormatter.format(value) : "—";
};

const SUMMARY_SECTIONS = [
  {
    key: "services",
    label: "Services",
    icon: Briefcase,
  },
  {
    key: "packages",
    label: "Packages",
    icon: Package,
  },
  {
    key: "tiers",
    label: "Service Tiers",
    icon: Layers,
  },
  {
    key: "locations",
    label: "Locations",
    icon: MapPin,
  },
  {
    key: "cities",
    label: "Cities",
    icon: Building2,
  },
  {
    key: "states",
    label: "States",
    icon: Map,
  },
];

const DEMAND_SECTIONS = [
  {
    key: "serviceDemand",
    title: "Service Demand",
    subtitle: "Distinct bookings containing each service",
  },
  {
    key: "packageDemand",
    title: "Package Demand",
    subtitle: "Distinct bookings containing each package",
  },
  {
    key: "tierDemand",
    title: "Tier Demand",
    subtitle: "Distinct bookings containing each tier",
  },
  {
    key: "locationDemand",
    title: "Location Demand",
    subtitle: "Distinct bookings containing each location",
  },
  {
    key: "cityDemand",
    title: "City Demand",
    subtitle: "Distinct bookings containing each city",
  },
  {
    key: "stateDemand",
    title: "State Demand",
    subtitle: "Distinct bookings containing each state",
  },
];

const readSection = (section) => {
  if (!section) {
    return null;
  }

  if (section.status === "error") {
    return null;
  }

  return section.data ?? null;
};

const CatalogueMetricCard = ({ config, section }) => {
  const Icon = config.icon;

  const data = readSection(section);

  const hasError = section?.status === "error";

  const total = typeof data === "number" ? data : (data?.total ?? data?.totalCount ?? data?.count);

  const active = data?.active ?? data?.activeCount;

  const inactive = data?.inactive ?? data?.inactiveCount;

  return (
    <div className={styles.statCard}>
      <div className={styles.statCardHeader}>
        <span className={styles.statLabel}>{config.label}</span>

        <div className={`${styles.iconWrapper} ${styles.iconBookings}`}>
          <Icon size={19} />
        </div>
      </div>

      <div className={styles.statCardBody}>
        <strong className={styles.statValue}>{hasError ? "—" : formatNumber(total)}</strong>
      </div>

      {hasError ? (
        <p className={styles.statSubtitle}>Unable to load metrics</p>
      ) : (
        <div className={styles.catalogueMetricFooter}>
          {typeof active === "number" && (
            <span className={styles.catalogueActive}>{formatNumber(active)} Active</span>
          )}

          {typeof inactive === "number" && (
            <span className={styles.catalogueInactive}>{formatNumber(inactive)} Inactive</span>
          )}

          {typeof active !== "number" && typeof inactive !== "number" && (
            <span className={styles.statSubtitle}>Total records</span>
          )}
        </div>
      )}
    </div>
  );
};

const normalizeRanking = (data) => {
  const records = Array.isArray(data)
    ? data
    : (data?.items ?? data?.rankings ?? data?.topItems ?? data?.rows);

  if (!Array.isArray(records)) {
    return null;
  }

  return records
    .map((item, index) => {
      const name =
        item.name ??
        item.label ??
        item.serviceName ??
        item.packageName ??
        item.tierName ??
        item.locationName ??
        item.cityName ??
        item.stateName;

      const count =
        item.count ??
        item.bookings ??
        item.bookingCount ??
        item.totalBookings ??
        item.coordinatorCount ??
        item.totalCoordinators ??
        item.coordinators;

      return {
        id: String(item.id ?? item._id ?? index),
        name: name ?? "Unknown",
        count,
      };
    })
    .filter(
      (item) => typeof item.count === "number" && Number.isFinite(item.count) && item.count >= 0,
    )
    .sort((a, b) => b.count - a.count);
};

const CatalogueRankingPanel = ({ title, subtitle, section, valueLabel = "Bookings" }) => {
  const data = readSection(section);

  const ranking = normalizeRanking(data);

  const records = ranking?.slice(0, 8) ?? [];

  const maxCount = Math.max(1, ...records.map((item) => item.count));

  const hasError = section?.status === "error";

  return (
    <div className={styles.mainPanel}>
      <div className={styles.panelHeader}>
        <div className={styles.panelTitleWrapper}>
          <h3 className={styles.panelTitle}>{title}</h3>

          <p className={styles.panelSubtitle}>{subtitle}</p>
        </div>

        <div className={`${styles.iconWrapper} ${styles.iconBookings}`}>
          <BarChart3 size={18} />
        </div>
      </div>

      {hasError ? (
        <p className={styles.panelMessage}>Unable to load analytics.</p>
      ) : ranking === null ? (
        <p className={styles.panelMessage}>Analytics data unavailable.</p>
      ) : records.length === 0 ? (
        <p className={styles.panelMessage}>No records available.</p>
      ) : (
        <div className={styles.catalogueRankingList}>
          {records.map((item, index) => (
            <div key={`${item.id}-${index}`} className={styles.catalogueRankingItem}>
              <div className={styles.catalogueRankingHeader}>
                <span className={styles.catalogueRank}>{index + 1}</span>

                <span className={styles.catalogueRankingName}>{item.name}</span>

                <strong className={styles.catalogueRankingCount}>{formatNumber(item.count)}</strong>
              </div>

              <div
                className={styles.catalogueRankingTrack}
                role="img"
                aria-label={`${item.name}: ${item.count} ${valueLabel}`}
              >
                <div
                  className={styles.catalogueRankingFill}
                  style={{
                    width: `${(item.count / maxCount) * 100}%`,
                  }}
                />
              </div>
            </div>
          ))}
        </div>
      )}

      {records.length > 0 && (
        <p className={styles.catalogueFootnote}>
          Showing up to 8 highest-ranked records. Bar lengths are relative to the highest count.
        </p>
      )}
    </div>
  );
};

const CatalogueAnalytics = ({ query }) => {
  const response = query?.data;

  const sections = response?.success === true ? response.data : response;

  const summarySections = SUMMARY_SECTIONS.filter(
    (config) => sections?.[config.key] != null && sections[config.key].status !== "forbidden",
  );

  const demandSections = DEMAND_SECTIONS.filter(
    (config) => sections?.[config.key] != null && sections[config.key].status !== "forbidden",
  );

  const hasCoverage = sections?.coverage != null && sections.coverage.status !== "forbidden";

  const hasPartialErrors = Object.values(sections ?? {}).some(
    (section) => section?.status === "error",
  );

  const tabs = [
    { id: "records", label: "Catalogue records", visible: summarySections.length > 0 },
    { id: "demand", label: "Booking demand", visible: demandSections.length > 0 },
    { id: "coverage", label: "Coordinator coverage", visible: hasCoverage },
  ].filter((tab) => tab.visible);
  const [selected, setSelected] = useState("records");
  const active = tabs.find((tab) => tab.id === selected)?.id ?? tabs[0]?.id;
  const hasSections = tabs.length > 0;

  return (
    <section
      className={styles.catalogueAnalyticsSection}
      aria-labelledby="catalogue-analytics-heading"
    >
      {/* Section header */}

      <div className={styles.analyticsHeader}>
        <div className={styles.panelTitleWrapper}>
          <h2 id="catalogue-analytics-heading" className={styles.panelTitle}>
            Catalogue & Location Analytics
          </h2>

          <p className={styles.panelSubtitle}>
            Services, packages, geographical coverage and booking demand.
          </p>
        </div>

        {query?.isFetching && <span className={styles.catalogueUpdating}>Updating...</span>}
      </div>

      {/* Initial loading */}

      {query?.isPending && !sections && (
        <div className={styles.mainPanel}>
          <p className={styles.panelMessage}>Loading catalogue analytics...</p>
        </div>
      )}

      {/* Initial error */}

      {query?.isError && !sections && (
        <div className={styles.mainPanel}>
          <p className={styles.panelMessage}>
            Unable to load catalogue analytics. Please refresh the dashboard.
          </p>
        </div>
      )}

      {/* Partial errors and stale data */}

      {sections && (hasPartialErrors || query?.isError) && (
        <div className={styles.catalogueNotice} role="status">
          <AlertCircle size={16} />

          <span>
            Some catalogue metrics could not be updated. Available data is displayed below.
          </span>
        </div>
      )}

      {hasSections && (
        <nav className={shell.subnav} aria-label="Catalogue sections">
          {tabs.map((tab) => (
            <button
              type="button"
              key={tab.id}
              aria-pressed={active === tab.id}
              onClick={() => setSelected(tab.id)}
            >
              {tab.label}
            </button>
          ))}
        </nav>
      )}
      {active === "demand" && (
        <p className={styles.catalogueFootnote}>
          All-time booking records (excluding deleted records). One booking may appear under
          multiple services or locations.
        </p>
      )}
      {/* Catalogue summary cards */}

      {active === "records" && (
        <div className={styles.catalogueMetrics}>
          {summarySections.map((config) => (
            <CatalogueMetricCard key={config.key} config={config} section={sections[config.key]} />
          ))}
        </div>
      )}

      {/* Booking demand analytics */}

      {active === "demand" && (
        <div className={styles.catalogueDetailsGrid}>
          {demandSections.map((config) => (
            <CatalogueRankingPanel
              key={config.key}
              title={config.title}
              subtitle={config.subtitle}
              section={sections[config.key]}
            />
          ))}
        </div>
      )}

      {/* Coordinator coverage */}

      {active === "coverage" && (
        <div className={styles.catalogueCoverageSection}>
          <div className={styles.catalogueCoverageHeading}>
            <Users size={18} />

            <h3 className={styles.panelTitle}>Coordinator Coverage</h3>
          </div>

          <CatalogueRankingPanel
            title="Location Coverage"
            subtitle="Active, approved coordinators by active location"
            section={sections.coverage}
            valueLabel="Coordinators"
          />
        </div>
      )}

      {/* Empty response */}

      {!query?.isPending && !query?.isError && !hasSections && (
        <div className={styles.mainPanel}>
          <p className={styles.panelMessage}>
            No catalogue analytics are available for your current access permissions.
          </p>
        </div>
      )}
    </section>
  );
};

export default CatalogueAnalytics;

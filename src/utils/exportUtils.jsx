import axiosInstance from "../api/axiosInstance";
import { toast } from "react-hot-toast";
import { escapeCsv } from "./csv";

export const exportToCSV = (
  data,
  fileName,
  columnsToExport = null
) => {
  if (
    !Array.isArray(data) ||
    data.length === 0
  ) {
    toast.error(
      "No data available to export"
    );

    return false;
  }

  const headers =
    columnsToExport ||
    Object.keys(data[0]);

  if (
    !Array.isArray(headers) ||
    !headers.length
  ) {
    toast.error(
      "No columns selected for export"
    );

    return false;
  }

  let url;
  let link;

  try {
    const csvRows = [
      headers.map(escapeCsv).join(","),

      ...data.map(row =>
        headers
          .map(fieldName =>
            escapeCsv(row[fieldName])
          )
          .join(",")
      ),
    ];

    const csvContent =
      "\uFEFF" + csvRows.join("\r\n");

    const blob = new Blob(
      [csvContent],
      {
        type: "text/csv;charset=utf-8;",
      }
    );

    url = window.URL.createObjectURL(blob);

    link = document.createElement("a");

    const date =
      new Date().toISOString().slice(0, 10);

    link.href = url;

    link.download =
      `${fileName}_${date}.csv`;

    document.body.appendChild(link);

    link.click();

    toast.success("Export started");

    return true;

  } catch (error) {
    console.error(
      "CSV export failed:",
      error
    );

    toast.error(
      "Failed to export data"
    );

    return false;

  } finally {
    link?.remove();

    if (url) {
      const downloadUrl = url;

      setTimeout(() => {
        window.URL.revokeObjectURL(
          downloadUrl
        );
      }, 1000);
    }
  }
};

export const extractExportId = (item) => {
  if (!item) return null;
  if (typeof item === 'string') return item;

  if (item._id) {
    if (typeof item._id === 'string') return item._id;
    if (item._id.$oid) return item._id.$oid;
  }

  if (item.id) {
    if (typeof item.id === 'string') return item.id;
  }

  const possibleKeys = [
    'bookingId', 'serviceCartId', 'userId', 'faqId', 'categoryId', 'tierId',
    'taxId', 'couponId', 'componentItemId', 'serviceId', 'packageId',
    'bannerId', 'policyId', 'reviewId', 'queryId', 'roleId', 'memberId'
  ];

  for (const k of possibleKeys) {
    if (typeof item[k] === 'string' && /^[0-9a-fA-F]{24}$/.test(item[k])) {
      return item[k];
    }
    if (item[k] && item[k].$oid) return item[k].$oid;
  }

  return null;
};

export const exportDataAPI = async (
  endpoint,
  payload,
  fileName
) => {
  const tid = toast.loading(
    `Exporting ${fileName}...`
  );

  let url = null;
  let link = null;

  try {
    const response =
      await axiosInstance.post(
        endpoint,
        payload,
        {
          responseType: "blob",
        }
      );


    // Ensure the API returned an actual file.
    if (!(response.data instanceof Blob)) {
      throw new Error(
        "Invalid export response"
      );
    }


    // Prevent empty file downloads.
    if (response.data.size === 0) {
      throw new Error(
        "The exported file is empty"
      );
    }


    // Normalize the response MIME type.
    const contentType = String(
      response.headers?.["content-type"] ||
      response.data.type ||
      ""
    )
      .split(";")[0]
      .trim()
      .toLowerCase();


    const allowedContentTypes = [
      "text/csv",
      "application/csv",
      "application/octet-stream",
    ];


    // Reject unexpected HTML, JSON or other files.
    if (
      !allowedContentTypes.includes(
        contentType
      )
    ) {
      let message =
        "The server did not return a CSV file";

      if (
        contentType === "application/json" ||
        contentType.endsWith("+json")
      ) {
        try {
          const parsed = JSON.parse(
            await response.data.text()
          );

          if (
            typeof parsed?.message === "string" &&
            parsed.message.trim()
          ) {
            message = parsed.message;
          }
        } catch {
          // Retain the default message.
        }
      }

      throw new Error(message);
    }


    // Preserve the server-generated CSV bytes.
    const blob = new Blob(
      [response.data],
      {
        type: "text/csv;charset=utf-8;",
      }
    );


    url = window.URL.createObjectURL(blob);

    link = document.createElement("a");

    link.href = url;

    const date =
      new Date().toISOString().slice(0, 10);

    link.download =
      `${fileName}_${date}.csv`;

    document.body.appendChild(link);

    link.click();


    toast.success(
      `${fileName} export started`,
      {
        id: tid,
      }
    );

    return true;

  } catch (error) {
    console.error(
      "Export Error:",
      error
    );

    let message =
      "Failed to export data";

    const errorData =
      error?.response?.data;


    // Axios returns error responses as Blobs
    // when responseType is configured as blob.
    if (errorData instanceof Blob) {
      try {
        const parsed = JSON.parse(
          await errorData.text()
        );

        if (
          typeof parsed?.message === "string" &&
          parsed.message.trim()
        ) {
          message = parsed.message;
        }
      } catch {
        // Retain the default error message.
      }

    } else if (
      typeof errorData?.message === "string" &&
      errorData.message.trim()
    ) {
      message = errorData.message;

    } else if (
      typeof error?.message === "string" &&
      error.message.trim()
    ) {
      message = error.message;
    }


    toast.error(
      message,
      {
        id: tid,
      }
    );

    return false;

  } finally {
    link?.remove();

    if (url) {
      const objectUrl = url;

      setTimeout(() => {
        window.URL.revokeObjectURL(
          objectUrl
        );
      }, 1000);
    }
  }
};
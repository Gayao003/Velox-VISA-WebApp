
export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({
      success: false,
      message: "Method not allowed",
    });
  }

  const apiUrl = process.env.VELOXHQ_API_URL;
  const apiToken = process.env.VELOXHQ_API_TOKEN;

  if (!apiUrl || !apiToken) {
    return res.status(500).json({
      success: false,
      message: "API environment variables are missing",
    });
  }

  try {
    const response = await fetch(
      `${apiUrl.replace(/\/$/, "")}/api/cashless-transactions`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-api-key": apiToken,
        },
        body: JSON.stringify(req.body),
      }
    );

    const data = await response.json();
    return res.status(response.status).json(data);

  } catch (error) {
    console.error("Cashless transactions proxy error:", error);

    return res.status(502).json({
      success: false,
      message: "Unable to connect to the MSSQL API",
    });
  }
}

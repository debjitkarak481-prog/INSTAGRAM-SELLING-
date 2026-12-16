const express = require("express");
const cors = require("cors");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());

// Serve static frontend files (like public/index.html)
app.use(express.static(path.join(__dirname, "public")));

const CASHFREE_CLIENT_ID = process.env.CASHFREE_CLIENT_ID;
const CASHFREE_CLIENT_SECRET = process.env.CASHFREE_CLIENT_SECRET;
const CASHFREE_BASE_URL =
  process.env.CASHFREE_ENV === "sandbox"
    ? "https://sandbox.cashfree.com/pg/orders"
    : "https://api.cashfree.com/pg/orders";

// Serve index.html on root route, or fallback to status JSON if missing
app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "index.html"), (err) => {
    if (err) {
      res.json({ status: "ok", service: "cashfree-backend" });
    }
  });
});

app.post("/create-order", async (req, res) => {
  try {
    if (!CASHFREE_CLIENT_ID || !CASHFREE_CLIENT_SECRET) {
      return res.status(500).json({
        error: "Missing CASHFREE_CLIENT_ID or CASHFREE_CLIENT_SECRET in environment variables"
      });
    }

    const {
      order_amount = 99,
      customer_phone = "9999999999",
      customer_email = "customer@example.com",
      return_url
    } = req.body || {};

    const orderId = "ORDER_" + Date.now();
    const customerId = "cust_" + Date.now();

    const payload = {
      order_id: orderId,
      order_amount: Number(order_amount),
      order_currency: "INR",
      customer_details: {
        customer_id: customerId,
        customer_phone: String(customer_phone),
        customer_email: String(customer_email)
      }
    };

    if (return_url && String(return_url).startsWith("https://")) {
      payload.order_meta = {
        return_url: String(return_url)
      };
    }

    const response = await fetch(CASHFREE_BASE_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-version": "2023-08-01",
        "x-client-id": CASHFREE_CLIENT_ID,
        "x-client-secret": CASHFREE_CLIENT_SECRET
      },
      body: JSON.stringify(payload)
    });

    const data = await response.json();

    if (!response.ok || !data.payment_session_id) {
      return res.status(response.status || 400).json({
        error: data.message || "Failed to create Cashfree order",
        details: data
      });
    }

    return res.status(200).json({
      success: true,
      order_id: data.order_id,
      payment_session_id: data.payment_session_id
    });
  } catch (err) {
    return res.status(500).json({
      error: "Server error while creating order",
      message: err.message
    });
  }
});

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});

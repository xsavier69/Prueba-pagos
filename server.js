require('dotenv').config();
const express = require('express');
const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);
const fetch = require('node-fetch');

const app = express();
app.use(express.static('public')); // Servir la carpeta public de forma segura
app.use(express.json());

const PAYPAL_CLIENT_ID = process.env.PAYPAL_CLIENT_ID;
const PAYPAL_APP_SECRET = process.env.PAYPAL_APP_SECRET;
const PAYPAL_API = 'https://api-m.sandbox.paypal.com';

app.post('/pagar', async (req, res) => {
    const { paymentMethod, token, orderId } = req.body;

    try {
        if (paymentMethod === 'stripe') {
            const paymentIntent = await stripe.paymentIntents.create({
                amount: 24900, // $249.00 USD
                currency: 'usd',
                payment_method: token,
                confirm: true,
                return_url: 'http://localhost:3000'
            });

            if (paymentIntent.status === 'succeeded' || paymentIntent.status === 'requires_action') {
                return res.json({ success: true, message: 'Pago exitoso', id: paymentIntent.id });
            } else {
                return res.status(400).json({ success: false, message: 'Fallo pago con tarjeta' });
            }

        } else if (paymentMethod === 'paypal') {
            const accessToken = await generatePayPalAccessToken();

            const response = await fetch(`${PAYPAL_API}/v2/checkout/orders/${orderId}/capture`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${accessToken}`
                }
            });

            const captureData = await response.json();

            if (captureData.status === 'COMPLETED') {
                return res.json({ success: true, message: 'Pago con PayPal exitoso', id: captureData.id });
            } else {
                return res.status(400).json({ success: false, message: 'Fallo al procesar PayPal', details: captureData });
            }
        } else {
            return res.status(400).json({ success: false, message: 'Método no soportado' });
        }
    } catch (error) {
        console.error("Error en servidor:", error);
        return res.status(500).json({ success: false, message: error.message });
    }
});

async function generatePayPalAccessToken() {
    const auth = Buffer.from(PAYPAL_CLIENT_ID + ':' + PAYPAL_APP_SECRET).toString('base64');
    const response = await fetch(`${PAYPAL_API}/v1/oauth2/token`, {
        method: 'POST',
        body: 'grant_type=client_credentials',
        headers: {
            'Authorization': `Basic ${auth}`,
            'Content-Type': 'application/x-www-form-urlencoded'
        }
    });
    const data = await response.json();
    return data.access_token;
}

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Servidor de pagos corriendo en http://localhost:${PORT}`));

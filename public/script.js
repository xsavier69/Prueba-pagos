document.addEventListener('DOMContentLoaded', () => {

    // --- UI Interactions ---

    // Size Selection
    const sizeBtns = document.querySelectorAll('.size-btn');
    sizeBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            sizeBtns.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
        });
    });

    // Color Selection
    const colorBtns = document.querySelectorAll('.color-btn');
    const colorText = document.querySelector('.selected-color-text');

    colorBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            colorBtns.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            colorText.textContent = btn.dataset.color;
        });
    });

    // Modal behavior
    const modal = document.getElementById('success-modal');
    const closeBtn = document.querySelector('.close-btn');
    const closeModalBtn = document.querySelector('.close-modal-btn');
    const txnIdSpan = document.getElementById('txn-id');

    const showModal = (transactionId) => {
        txnIdSpan.textContent = transactionId;
        modal.classList.remove('hidden');
    };

    const hideModal = () => {
        modal.classList.add('hidden');
    };

    closeBtn.addEventListener('click', hideModal);
    closeModalBtn.addEventListener('click', hideModal);

    // --- PayPal Smart Buttons Integration ---

    // Make sure we have the paypal object loaded
    if (window.paypal) {
        paypal.Buttons({
            // Aesthetics of the payment buttons
            style: {
                color: 'gold',     // 'gold', 'blue', 'silver', 'black', 'white'
                shape: 'rect',    // 'rect' or 'pill'
                label: 'checkout', // 'checkout', 'pay', 'buynow', 'paypal', 'installment'
                layout: 'vertical',
            },

            // Set up the transaction
            createOrder: function (data, actions) {
                return actions.order.create({
                    purchase_units: [{
                        description: "Aura X Sneakers - " + colorText.textContent,
                        amount: {
                            currency_code: "USD",
                            value: "249.00" // Hardcoded for this static page example
                        }
                    }]
                });
            },

            // Finalize the transaction
            onApprove: function (data, actions) {
                // The user authorized the payment in the PayPal popup.
                // We send the Order ID to OUR Node.js backend so it can capture the funds securely.
                return enviarPagoAlBackend({
                    paymentMethod: 'paypal',
                    orderId: data.orderID
                });
            },

            // Handle errors
            onError: function (err) {
                console.error("PayPal Checkout Error:", err);
                alert("Hubo un error al procesar el pago. Por favor intenta de nuevo.");
            }
        }).render('#paypal-button-container');
    } else {
        console.error("PayPal SDK no detectado. Revisa la conexión de red.");
        document.getElementById('paypal-button-container').innerHTML = "<p style='color:red;'>El módulo de pago no pudo cargar.</p>";
    }

    // --- Tab Switching Logic ---
    const payTabs = document.querySelectorAll('.pay-tab');
    const payViews = document.querySelectorAll('.payment-view');

    payTabs.forEach(tab => {
        tab.addEventListener('click', () => {
            // Remove active classes
            payTabs.forEach(t => t.classList.remove('active'));
            payViews.forEach(v => v.classList.remove('active-view'));

            // Add active class to clicked tab and corresponding view
            tab.classList.add('active');
            const target = tab.dataset.target;
            document.getElementById(target).classList.add('active-view');
        });
    });

    // --- Stripe Elements Integration ---
    if (window.Stripe) {
        // Initialize Stripe with a test public key
        const stripe = Stripe('pk_test_dummy_key_reemplazame_456');
        const elements = stripe.elements();

        // Element styling options matching dark mode aesthetics
        const style = {
            base: {
                color: '#ffffff',
                fontFamily: '"Inter", sans-serif',
                fontSmoothing: 'antialiased',
                fontSize: '16px',
                '::placeholder': {
                    color: '#a0a4b8'
                }
            },
            invalid: {
                color: '#ff3b30',
                iconColor: '#ff3b30'
            }
        };

        const cardElement = elements.create('card', { style: style });
        cardElement.mount('#card-element');

        const form = document.getElementById('stripe-payment-form');
        const submitBtn = document.getElementById('submit-stripe-btn');
        const errorDisplay = document.getElementById('card-errors');

        form.addEventListener('submit', async (event) => {
            event.preventDefault();
            submitBtn.disabled = true;
            submitBtn.innerHTML = 'Procesando...';
            errorDisplay.textContent = '';

            // Request Stripe to tokenize the credit card securely
            const { paymentMethod, error } = await stripe.createPaymentMethod({
                type: 'card',
                card: cardElement,
            });

            if (error) {
                errorDisplay.textContent = error.message;
                submitBtn.disabled = false;
                submitBtn.innerHTML = 'Pagar Seguro <span class="arrow">→</span>';
            } else {
                // Send the generated token to the Node.js backend
                await enviarPagoAlBackend({
                    paymentMethod: 'stripe',
                    token: paymentMethod.id
                });
                submitBtn.disabled = false;
                submitBtn.innerHTML = 'Pagar Seguro <span class="arrow">→</span>';
            }
        });
    } else {
        console.error("Stripe SDK no detectado.");
        document.getElementById('card-view').innerHTML = "<p style='color:red;'>El módulo de pago con tarjeta no pudo cargar.</p>";
    }

    // --- Backend Communication Helper ---
    async function enviarPagoAlBackend(dataPayload) {
        try {
            const response = await fetch('/pagar', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(dataPayload)
            });

            const result = await response.json();

            if (result.success) {
                // Show our custom success modal
                showModal(result.id);
            } else {
                alert("Fallo el pago: " + result.message);
            }
        } catch (err) {
            console.error("Error al comunicarse con el backend:", err);
            alert("Error de red al procesar el pago.");
        }
    }
});

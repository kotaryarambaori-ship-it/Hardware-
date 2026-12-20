# Ashutosh Gupta Hardware Store

Responsive online hardware catalogue for **Ashutosh Gupta Hardware Store**, Village Post Panduwa, Bara, Prayagraj, Uttar Pradesh.

## Features
- Colourful long-scroll responsive storefront with online product photos
- Categories, product cards, live search and category filtering
- Enquiry form (no mobile number required)
- PostgreSQL-backed product catalogue and enquiry storage
- Password-protected admin page to add/hide products and read enquiries
- Health endpoint: `/api/health`

## Deploy on Render
1. In Render choose **New + → Blueprint** and connect this GitHub repository.
2. Render reads `render.yaml` and provisions the Node web service and PostgreSQL database.
3. Set a strong private value for `ADMIN_PASSWORD` in the web service environment.
4. Deploy. Check `https://YOUR-SERVICE.onrender.com/api/health`; database should show `connected`.
5. Open `/admin.html` to manage products and read enquiries.

## Notes
- Product prices are intentionally not invented; the storefront asks customers to enquire.
- Photos are illustrative online category photos, not verified photographs of the actual shop or stock.
- No mobile number, phone field, WhatsApp link, payment gateway or fabricated business contact details are included.
- The database is PostgreSQL. For durable live data, deploy with the Render database defined in `render.yaml`.

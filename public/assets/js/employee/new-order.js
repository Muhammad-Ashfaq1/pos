/**
 * Employee — New Order page orchestrator.
 *
 * Renders unified catalog cards (categories / sub-cats / products / search results)
 * using the shared <template id="catalog-card-template"> so every level looks identical.
 * Talks to the backend exclusively through window.Catalog (catalog-api.js).
 *
 * Draft carts are autosaved to the backend until checkout; checkout posts the
 * active draft order to the existing save endpoint and then removes the saved
 * draft.
 */

(function ($) {
    'use strict';

    if (typeof $ === 'undefined') return;
    if (window.__employeeNewOrderInitialized) return;
    window.__employeeNewOrderInitialized = true;

    const csrfToken = $('meta[name="csrf-token"]').attr('content');
    const orderSettings = window.orderSettings || { vehicleRequired: true, returnDaysAfterPurchase: 30 };
    const invoiceMode = !!orderSettings.invoiceMode;
    const invoicesIndexUrl = orderSettings.invoicesIndexUrl || '';
    $.ajaxSetup({
        headers: { 'X-CSRF-TOKEN': csrfToken, 'X-Requested-With': 'XMLHttpRequest', Accept: 'application/json' },
    });

    // ─── Navigation state ──────────────────────────────────────────────
    // Stack of { level: 'categories'|'subCategories'|'products', meta: {...} }
    const navStack = [];
    let searchTimer = null;
    const orders = []; // [{ id, label, items, customer, vehicle }]
    let activeOrderId = null;
    let nextOrderNumber = 1;
    let currentProducts = []; // Store current products for detail view
    let isRestoringOrderMeta = false;
    let isSavingOrder = false;
    let isHydratingSavedCart = false;
    let cartPersistenceReady = false;
    let cartSaveTimer = null;
    let serviceFeeRowSeed = null;
    let serviceFeeEditFallback = null;
    let pendingServiceFeeEdit = null;
    let paymentAmountInput = '';
    let paymentMethod = '';

    // ─── DOM refs ──────────────────────────────────────────────────────
    const $title = $('.catalog-title');
    const $backBtn = $('.catalog-back-btn');
    const $searchInput = $('.catalog-search');
    const $searchClear = $('.catalog-search-clear');
    const $catalogView = $('.catalog-view');
    const $grid = $('.catalog-grid');
    const $searchView = $('.catalog-search-view');
    const $productView = $('.product-details-view');

    // Dynamic draft orders

    function getActiveOrder() {
        return orders.find(function (order) { return order.id === activeOrderId; }) || null;
    }

    function currentCart() {
        const order = getActiveOrder();
        return order ? order.items : [];
    }

    function inCartQuantity(productId) {
        const item = currentCart().find(function (cartItem) {
            return String(cartItem.id) === String(productId);
        });

        return item ? Number(item.qty) || 0 : 0;
    }

    function syncVisibleProductCardCartCounts() {
        $('.product-detail-card').each(function () {
            const $card = $(this);
            const productId = $card.data('id');
            $card.find('.product-in-cart-count').text(inCartQuantity(productId));
        });
    }

    function resolvedDeferred(value) {
        const deferred = $.Deferred();
        deferred.resolve(value);

        return deferred.promise();
    }

    function draftCartRoutes() {
        const routes = window.catalogRoutes || {};

        return {
            show: routes.cartShow || '',
            save: routes.cartSave || '',
            destroy: routes.cartDestroy || ''
        };
    }

    function normalizeDraftItem(item) {
        if (!item || !item.id) return null;

        return {
            id: parseInt(item.id, 10),
            name: item.name || 'Product',
            price: roundMoney(item.price),
            qty: Math.max(parseInt(item.qty, 10) || 1, 1),
            discount: item.discount || null,
            tax_percentage: Number(item.tax_percentage) || 0,
            current_stock: parseInt(item.current_stock, 10) || 0,
            track_inventory: isTruthyFlag(item.track_inventory)
        };
    }

    function normalizeDraftOrder(order, index) {
        if (!order || !order.id) return null;

        const savedOrderId = order.saved_order_id
            ? parseInt(order.saved_order_id, 10)
            : null;

        return {
            id: String(order.id),
            label: order.label || ('Order ' + (index + 1)),
            saved_order_id: savedOrderId && savedOrderId > 0 ? savedOrderId : null,
            items: (Array.isArray(order.items) ? order.items : [])
                .map(normalizeDraftItem)
                .filter(Boolean),
            customer: order.customer || null,
            vehicle: order.vehicle || null,
            serviceFees: Array.isArray(order.serviceFees) ? order.serviceFees : [],
            appliedCards: order.appliedCards && typeof order.appliedCards === 'object'
                ? {
                    discount: order.appliedCards.discount || null,
                    gift: order.appliedCards.gift || null,
                    reward: order.appliedCards.reward || null
                }
                : { discount: null, gift: null, reward: null },
            creditsApplied: roundMoney(order.creditsApplied || 0),
            notes: order.notes || null,
            receiptEmail: order.receiptEmail || null
        };
    }

    function draftCartPayload() {
        saveActiveOrderMeta();

        return {
            orders: orders.map(function (order) {
                return {
                    id: order.id,
                    label: order.label,
                    saved_order_id: order.saved_order_id || null,
                    items: order.items || [],
                    customer: order.customer || null,
                    vehicle: order.vehicle || null,
                    serviceFees: orderServiceFees(order),
                    appliedCards: order.appliedCards || { discount: null, gift: null, reward: null },
                    creditsApplied: roundMoney(order.creditsApplied || 0),
                    notes: order.notes || null,
                    receiptEmail: order.receiptEmail || null
                };
            }),
            active_order_id: activeOrderId,
            next_order_number: nextOrderNumber
        };
    }

    function hydrateDraftCart(payload) {
        payload = payload || {};
        isHydratingSavedCart = true;

        orders.length = 0;
        (Array.isArray(payload.orders) ? payload.orders : []).forEach(function (order, index) {
            const normalized = normalizeDraftOrder(order, index);
            if (normalized) {
                orders.push(normalized);
            }
        });

        const savedActiveId = payload.active_order_id ? String(payload.active_order_id) : null;
        activeOrderId = orders.some(function (order) { return order.id === savedActiveId; })
            ? savedActiveId
            : (orders[0] ? orders[0].id : null);

        nextOrderNumber = Math.max(parseInt(payload.next_order_number, 10) || 1, orders.length + 1, 1);
        isHydratingSavedCart = false;
    }

    function applyEditOrder(editOrder) {
        const normalized = normalizeDraftOrder(editOrder, orders.length);
        if (!normalized) return false;

        isHydratingSavedCart = true;

        const existingIndex = orders.findIndex(function (order) {
            return order.saved_order_id
                && String(order.saved_order_id) === String(normalized.saved_order_id);
        });

        if (existingIndex >= 0) {
            orders.splice(existingIndex, 1, normalized);
        } else {
            orders.push(normalized);
        }

        activeOrderId = normalized.id;
        nextOrderNumber = Math.max(nextOrderNumber, orders.length + 1, 1);
        isHydratingSavedCart = false;

        return true;
    }

    /**
     * "New Order" must not reopen a cart that was seeded from Process Order.
     * Keep only plain drafts (no saved_order_id); drop estimate-linked drafts.
     */
    function discardEstimateDraftsForFreshOrder() {
        const remaining = orders.filter(function (order) {
            return !order.saved_order_id;
        });

        if (remaining.length === orders.length) {
            return false;
        }

        isHydratingSavedCart = true;
        orders.length = 0;
        remaining.forEach(function (order) {
            orders.push(order);
        });

        activeOrderId = orders.some(function (order) { return order.id === activeOrderId; })
            ? activeOrderId
            : (orders[0] ? orders[0].id : null);
        isHydratingSavedCart = false;

        return true;
    }

    function loadDraftCart() {
        const showUrl = draftCartRoutes().show;

        if (!showUrl) {
            cartPersistenceReady = true;
            return resolvedDeferred();
        }

        return $.get(showUrl)
            .done(function (response) {
                hydrateDraftCart(response.data || {});
            })
            .fail(function () {
                notifyOrder('warning', 'Saved cart could not be loaded.');
            })
            .always(function () {
                cartPersistenceReady = true;
            });
    }

    function persistDraftCartNow() {
        const routes = draftCartRoutes();

        if (cartSaveTimer) {
            clearTimeout(cartSaveTimer);
            cartSaveTimer = null;
        }

        if (!cartPersistenceReady || isHydratingSavedCart) {
            return resolvedDeferred();
        }

        const payload = draftCartPayload();

        if (payload.orders.length === 0 && routes.destroy) {
            return $.ajax({
                url: routes.destroy,
                method: 'DELETE',
            }).fail(function () {
                notifyOrder('warning', 'Cart could not be cleared after save.');
            });
        }

        if (!routes.save) {
            return resolvedDeferred();
        }

        return $.ajax({
            url: routes.save,
            method: 'POST',
            data: JSON.stringify(payload),
            contentType: 'application/json',
        }).fail(function () {
            notifyOrder('warning', 'Cart could not be saved for reload.');
        });
    }

    function scheduleDraftCartSave(delay) {
        if (!cartPersistenceReady || isHydratingSavedCart) return;

        if (cartSaveTimer) {
            clearTimeout(cartSaveTimer);
        }

        cartSaveTimer = setTimeout(function () {
            persistDraftCartNow();
        }, delay === undefined ? 500 : delay);
    }

    function ensureActiveOrder() {
        return getActiveOrder() || createOrder(true);
    }

    function pickSelectionValue(primary, fallback, key) {
        if (primary && primary[key] !== undefined) return primary[key];
        if (fallback && fallback[key] !== undefined) return fallback[key];

        return undefined;
    }

    function readSelectSelections($select) {
        const value = $select.val();
        const values = Array.isArray(value)
            ? value.filter(function (item) { return item !== null && item !== undefined && item !== ''; })
            : (value ? [value] : []);

        if (!values.length) return [];

        const optionByValue = {};
        $select.find('option:selected').each(function () {
            optionByValue[String(this.value)] = {
                text: $(this).text(),
                data: $(this).data('selection') || {}
            };
        });

        const selectedItems = $select.data('select2') ? ($select.select2('data') || []) : [];

        return values.map(function (itemValue) {
            const id = String(itemValue);
            const option = optionByValue[id] || {};
            const selectedData = selectedItems.find(function (item) {
                return String(item.id) === id;
            }) || {};
            const optionData = option.data || {};
            const text = option.text || selectedData.text || id;
            const selection = { id: itemValue, text: text || itemValue };

            [
                'customer_type',
                'phone',
                'email',
                'credit_balance',
                'discount_id',
                'discount',
                'discount_group_id',
                'discount_group',
                'name',
                'code',
                'category_name',
                'standard_price',
                'tax_percentage',
                'is_active'
            ].forEach(function (key) {
                const selectedValue = pickSelectionValue(optionData, selectedData, key);
                if (selectedValue !== undefined) {
                    selection[key] = selectedValue;
                }
            });

            return selection;
        });
    }

    function readSelectSelection($select) {
        return readSelectSelections($select)[0] || null;
    }

    function setSelectSelections($select, selections, options) {
        if (!$select.length) return;

        options = options || {};
        const silent = Boolean(options.silent);
        const isMultiple = $select.prop('multiple');
        const normalized = Array.isArray(selections)
            ? selections.filter(function (selection) { return selection && selection.id; })
            : [];

        if (!normalized.length) {
            $select.val(isMultiple ? [] : null);
            if (!silent) {
                $select.trigger('change');
            }
            return;
        }

        const ids = [];
        normalized.forEach(function (selection) {
            const id = String(selection.id);
            const label = selection.text || selection.name || id;
            ids.push(id);

            const $existing = $select.find('option').filter(function () {
                return String(this.value) === id;
            }).first();

            if ($existing.length) {
                $existing.text(label);
                $existing.prop('selected', true);
                $existing.data('selection', selection);
            } else {
                const option = new Option(label, selection.id, true, true);
                $(option).data('selection', selection);
                $select.append(option);
            }
        });

        $select.val(isMultiple ? ids : ids[0]);
        if (!silent) {
            $select.trigger('change');
        }
    }

    function setSelectSelection($select, selection) {
        if (!$select.length) return;

        if (!selection || !selection.id) {
            setSelectSelections($select, []);
            return;
        }

        setSelectSelections($select, [selection]);
    }

    function readServiceFeeSelections() {
        const selected = readSelectSelections($('#order_service_filter')).filter(function (service) {
            return service && service.id;
        });

        if (selected.length) {
            return selected;
        }

        if (serviceFeeEditFallback && serviceFeeEditFallback.id) {
            return [serviceFeeEditFallback];
        }

        return [];
    }

    function saveActiveOrderMeta() {
        const order = getActiveOrder();
        if (!order) return;

        order.customer = readSelectSelection($('#customer_type_filter'));
        order.vehicle = readSelectSelection($('#add_vehicle_filter'));
    }

    function customerSelectionFromData(customer) {
        if (!customer || !customer.id) return null;

        const balance = customer.credit_balance;
        const hasBalance = balance !== undefined && balance !== null && balance !== '';

        return {
            id: customer.id,
            text: customer.text || customer.name || customer.id,
            customer_type: customer.customer_type,
            phone: customer.phone,
            email: customer.email,
            credit_balance: hasBalance ? Number(balance) : null,
            discount_id: customer.discount_id || null,
            discount: customer.discount || null,
            discount_group_id: customer.discount_group_id || null,
            discount_group: customer.discount_group || null
        };
    }

    function syncCustomerSelectionFromSelect() {
        const order = getActiveOrder();
        const $customerSelect = $('#customer_type_filter');
        if (!order || !$customerSelect.length) return null;

        let raw = null;
        try {
            if ($customerSelect.data('select2')) {
                raw = ($customerSelect.select2('data') || [])[0] || null;
            }
        } catch (error) {
            raw = null;
        }

        if (!raw || !raw.id) {
            raw = readSelectSelection($customerSelect);
        }
        if (!raw || !raw.id) {
            order.customer = null;
            return null;
        }

        const previous = order.customer || {};
        const merged = Object.assign({}, previous, raw);
        if (
            (merged.credit_balance === undefined || merged.credit_balance === null || merged.credit_balance === '')
            && previous.credit_balance !== undefined
            && previous.credit_balance !== null
        ) {
            merged.credit_balance = previous.credit_balance;
        }

        // Only update order state — do not write back to the select.
        // setSelectSelection() triggers change → this function again → stack overflow.
        order.customer = customerSelectionFromData(merged);
        return order.customer;
    }

    function ensureCustomerCreditBalance(order) {
        if (!order || !order.customer || !order.customer.id) {
            return $.Deferred().resolve(order).promise();
        }

        const url = (window.catalogRoutes || {}).dropdownCustomers;
        if (!url) {
            return $.Deferred().resolve(order).promise();
        }

        return $.ajax({
            url: url,
            method: 'GET',
            data: { id: order.customer.id, per_page: 1 }
        }).then(function (response) {
            const row = (response && response.results && response.results[0]) || null;
            if (row && String(row.id) === String(order.customer.id)) {
                order.customer = customerSelectionFromData(Object.assign({}, order.customer, row));
                setSelectSelections($('#customer_type_filter'), [order.customer], { silent: true });
            }

            return order;
        }, function () {
            return order;
        });
    }

    function restoreActiveOrderMeta() {
        const order = getActiveOrder();
        isRestoringOrderMeta = true;
        setSelectSelection($('#customer_type_filter'), order ? order.customer : null);
        setSelectSelection($('#add_vehicle_filter'), order ? order.vehicle : null);
        isRestoringOrderMeta = false;
    }

    function formatOrderText(order) {
        const totals = totalsForOrder(order);
        const qty = totals.quantity;
        const serviceCount = normalizedServiceFees(orderServiceFees(order)).length;
        const labels = [];

        if (qty === 0 && serviceCount === 0) {
            return order.label;
        }

        if (qty > 0) {
            labels.push(qty + ' item' + (qty === 1 ? '' : 's'));
        }

        if (serviceCount > 0) {
            labels.push(serviceCount + ' service' + (serviceCount === 1 ? '' : 's'));
        }

        return order.label + ' - ' + labels.join(', ') + ' - ' + formatMoney(totals.total);
    }

    function refreshOrderDropdown() {
        const $select = $('#order_type_filter');
        if (!$select.length) return;

        $select.empty().append(new Option('', '', false, false));
        orders.forEach(function (order) {
            $select.append(new Option(formatOrderText(order), order.id, false, order.id === activeOrderId));
        });
        $select.val(activeOrderId || '');

        if ($select.data('select2')) {
            $select.trigger('change.select2');
        }
    }

    function selectOrder(orderId) {
        const exists = orders.some(function (order) { return order.id === orderId; });
        if (!exists) return;

        if (activeOrderId !== orderId) {
            saveActiveOrderMeta();
        }

        activeOrderId = orderId;
        refreshOrderDropdown();
        restoreActiveOrderMeta();
        fillServiceFeeForm();
        renderCart();
        scheduleDraftCartSave();
    }

    function createOrder(carryCurrentSelection) {
        const order = {
            id: 'draft-' + nextOrderNumber + '-' + Date.now(),
            label: 'Order ' + nextOrderNumber,
            saved_order_id: null,
            items: [],
            customer: carryCurrentSelection ? readSelectSelection($('#customer_type_filter')) : null,
            vehicle: carryCurrentSelection ? readSelectSelection($('#add_vehicle_filter')) : null,
            serviceFees: [],
            appliedCards: { discount: null, gift: null, reward: null },
            creditsApplied: 0,
            notes: null,
            receiptEmail: null
        };

        nextOrderNumber += 1;
        orders.push(order);
        selectOrder(order.id);
        return order;
    }

    // ─── Card rendering (uses shared <template> partial) ───────────────

    function encodePayload(value) {
        if (!value) return '';

        try {
            return encodeURIComponent(JSON.stringify(value));
        } catch (error) {
            return '';
        }
    }

    function decodePayload(value) {
        if (!value) return null;

        try {
            return JSON.parse(decodeURIComponent(value));
        } catch (error) {
            return null;
        }
    }

    function buildCard(item) {
        const tpl = document.getElementById('catalog-card-template');
        if (!tpl) return '';

        const node = tpl.content.cloneNode(true);
        const $col = $(node).find('.col-md-4');
        const $card = $col.find('.catalog-card');
        const $title = $col.find('.catalog-card-title');

        $card.attr('data-type', item.type);
        $card.attr('data-id', item.id);
        $card.attr('data-name', item.name);
        $title.text(item.name);

        // Product cards keep price/sku/barcode as data-* (read on click), but the
        // VISUAL stays identical to category cards — same size, same content.
        if (item.type === 'product') {
            $card.attr('data-price', Number(item.sale_price || 0).toFixed(2));
            $card.attr('data-sku', item.sku || '');
            $card.attr('data-barcode', item.barcode || '');
            $card.attr('data-stock', item.current_stock || 0);
            $card.attr('data-track-inventory', item.track_inventory ? '1' : '0');
            $card.attr('data-image', item.image_url || '');
            $card.attr('data-discount', encodePayload(item.discount || null));
            $card.attr('data-tax-percentage', item.tax_percentage || 0);
            $card.attr('data-service', encodePayload(item.service || null));
        }

        return $col[0].outerHTML;
    }

    function isItemOutOfStock(item) {
        const trackInventory = isTruthyFlag(item.track_inventory);
        const stock = parseInt(item.current_stock, 10) || 0;
        return trackInventory && stock <= 0;
    }

    function renderAddToCartButtonHtml(isOutOfStock, isPosStyle) {
        if (isOutOfStock) {
            if (isPosStyle) {
                return '<button type="button" class="btn btn-secondary pos-product-add-btn disabled" disabled aria-disabled="true">'
                    + '<i class="ti tabler-package-off"></i><span>Out of Stock</span>'
                    + '</button>';
            }
            return '<button type="button" class="btn btn-secondary btn-sm rounded-pill fw-bold w-100 disabled" disabled aria-disabled="true">'
                + '<i class="ti tabler-package-off me-1"></i> Out of Stock'
                + '</button>';
        }

        if (isPosStyle) {
            return '<button type="button" class="btn btn-primary pos-product-add-btn btn-add-to-cart">'
                + '<i class="ti tabler-shopping-cart"></i><span>Add to Cart</span>'
                + '</button>';
        }
        return '<button type="button" class="btn btn-primary btn-sm rounded-pill fw-bold w-100 btn-add-to-cart shadow-primary">'
            + '<i class="ti tabler-shopping-cart me-1"></i> Add to Cart'
            + '</button>';
    }

    function productImageUrl(value) {
        if (!value) return '';
        try {
            const url = new URL(value, window.location.href);
            return ['http:', 'https:'].includes(url.protocol) ? url.href : '';
        } catch {
            return '';
        }
    }

    function buildProductDetailCard(item) {
        const price = formatMoney(Number(item.sale_price || 0));
        const stock = parseInt(item.current_stock, 10) || 0;
        const sku = item.sku || '—';
        const barcode = item.barcode || '—';
        const imageUrl = productImageUrl(item.image_url);
        const hasImage = Boolean(imageUrl);
        const discountText = item.discount ? discountLabel(item.discount) : '';
        const trackInventory = isTruthyFlag(item.track_inventory);
        const isOutOfStock = isItemOutOfStock(item);

        return ''
            + '<div class="col-md-4">'
            + '  <div class="card border-0 shadow-sm rounded-4 product-detail-card" '
            + '       data-type="product" data-id="' + escape(item.id) + '" data-name="' + escape(item.name) + '" '
            + '       data-price="' + Number(item.sale_price || 0).toFixed(2) + '" '
            + '       data-sku="' + escape(item.sku || '') + '" '
            + '       data-barcode="' + escape(item.barcode || '') + '" '
            + '       data-stock="' + stock + '" '
            + '       data-track-inventory="' + (trackInventory ? '1' : '0') + '" '
            + '       data-image="' + escape(imageUrl) + '" '
            + '       data-discount="' + encodePayload(item.discount || null) + '" '
            + '       data-tax-percentage="' + escape(item.tax_percentage || 0) + '" '
            + '       data-service="' + encodePayload(item.service || null) + '">'
            + '    <div class="card-body p-3">'
            + '      <div class="d-flex align-items-center gap-3 mb-3">'
            + '        <div class="avatar avatar-lg flex-shrink-0">'
            + '          <div class="avatar-initial rounded-3 bg-label-primary product-image-container">'
            + '            <i class="ti tabler-package fs-3 product-default-icon"></i>'
            + '            ' + (hasImage
                ? '<img src="' + escape(imageUrl) + '" alt="' + escape(item.name) + '" class="rounded-3 w-100 h-100 object-fit-cover product-image" />'
                : '')
            + '          </div>'
            + '        </div>'
            + '        <div class="flex-grow-1 min-w-0">'
            + '          <h6 class="fw-bold text-dark mb-1 text-truncate">' + escape(item.name) + '</h6>'
            + '          <div class="d-flex gap-1 flex-wrap">'
            + '            <small class="badge bg-label-secondary px-2 rounded-pill fs-tiny">SKU: ' + escape(sku) + '</small>'
            + '            <small class="badge bg-label-info px-2 rounded-pill fs-tiny">BC: ' + escape(barcode) + '</small>'
            + '          </div>'
            + '        </div>'
            + '      </div>'
            + '      <div class="bg-light p-2 rounded-3 mb-3 border-start border-primary border-3">'
            + '        <div class="d-flex justify-content-between align-items-center">'
            + '          <span class="text-muted fw-semibold small">Unit Price</span>'
            + '          <h5 class="fw-bold text-primary mb-0">' + escape(price) + '</h5>'
            + '        </div>'
            + '      </div>'
            + '      ' + (discountText ? '<div class="product-discount-banner mb-2"><small class="text-success"><i class="ti tabler-discount-2"></i> ' + escape(discountText) + '</small></div>' : '')
            + '      <div class="d-flex gap-2 mb-3">'
            + '        <div class="flex-grow-1 bg-label-primary bg-opacity-10 p-2 rounded-3 border border-primary border-opacity-10 text-center">'
            + '          <small class="text-muted d-block small fw-semibold text-uppercase" style="font-size: 0.55rem;">Available</small>'
            + '          <span class="fw-bold ' + (isOutOfStock ? 'text-danger' : 'text-primary') + ' product-available-stock">' + stock + '</span>'
            + '        </div>'
            + '        <div class="flex-grow-1">'
            + '          <div class="input-group input-group-sm border border-primary rounded-pill overflow-hidden">'
            + '            <button class="btn btn-outline-primary border-0 px-2 product-qty-minus-btn" type="button"' + (isOutOfStock ? ' disabled' : '') + '><i class="ti tabler-minus fs-5"></i></button>'
            + '            <input type="number" min="1" step="1" class="form-control border-0 text-center fw-bold product-qty-input bg-white" value="' + (isOutOfStock ? '0' : '1') + '"' + (isOutOfStock ? ' disabled' : '') + ' />'
            + '            <button class="btn btn-outline-primary border-0 px-2 product-qty-plus-btn" type="button"' + (isOutOfStock ? ' disabled' : '') + '><i class="ti tabler-plus fs-5"></i></button>'
            + '          </div>'
            + '        </div>'
            + '      </div>'
            +        renderAddToCartButtonHtml(isOutOfStock, false)
            + '    </div>'
            + '  </div>'
            + '</div>';
    }

    function buildPosProductCard(item) {
        const productId = parseInt(item.id, 10);
        const unitPrice = Number(item.sale_price ?? item.price ?? 0);
        const price = formatMoney(unitPrice);
        const stock = parseInt(item.current_stock, 10) || 0;
        const sku = item.sku || '---';
        const barcode = item.barcode || '---';
        const imageUrl = productImageUrl(item.image_url);
        const hasImage = Boolean(imageUrl);
        const discountText = item.discount ? discountLabel(item.discount) : '';
        const trackInventory = isTruthyFlag(item.track_inventory);
        const inCartQty = inCartQuantity(productId);
        const isOutOfStock = isItemOutOfStock(item);

        return ''
            + '<div class="col-md-4">'
            + '  <div class="' + (document.querySelector('.pos-order-glass') ? 'pos-glass-card pos-tone-primary pos-product-card product-detail-card' : 'card border-0 pos-product-card product-detail-card') + '"'
            + '       data-type="product" data-id="' + productId + '" data-name="' + escape(item.name || 'Product') + '"'
            + '       data-price="' + unitPrice.toFixed(2) + '"'
            + '       data-sku="' + escape(item.sku || '') + '"'
            + '       data-barcode="' + escape(item.barcode || '') + '"'
            + '       data-stock="' + stock + '"'
            + '       data-track-inventory="' + (trackInventory ? '1' : '0') + '"'
            + '       data-image="' + escape(imageUrl) + '"'
            + '       data-discount="' + encodePayload(item.discount || null) + '"'
            + '       data-tax-percentage="' + escape(item.tax_percentage || 0) + '"'
            + '       data-service="' + encodePayload(item.service || null) + '">'
            + '    <div class="pos-product-head">'
            + '      <div class="pos-product-image product-image-container">'
            + '        <i class="ti tabler-photo product-default-icon' + (hasImage ? ' d-none' : '') + '"></i>'
            + '        ' + (hasImage ? '<img src="' + escape(imageUrl) + '" alt="' + escape(item.name || 'Product') + '" class="product-image" />' : '')
            + '      </div>'
            + '      <div class="pos-product-title-wrap">'
            + '        <h5 class="pos-product-title">' + escape(item.name || 'Product') + '</h5>'
            + '        <div class="pos-product-badges">'
            + '          <span class="pos-product-badge pos-product-sku">SKU: ' + escape(sku) + '</span>'
            + '          <span class="pos-product-badge pos-product-barcode">BC: ' + escape(barcode) + '</span>'
            + '        </div>'
            + '      </div>'
            + '    </div>'
            + '    <div class="pos-product-price-row">'
            + '      <span>Unit Price</span>'
            + '      <strong>' + escape(price) + '</strong>'
            + '    </div>'
            + '    <div class="pos-product-stats">'
            + '      <div class="pos-product-stat pos-product-stat-cart">'
            + '        <span>In Cart</span>'
            + '        <strong class="product-in-cart-count">' + inCartQty + '</strong>'
            + '      </div>'
            + '      <div class="pos-product-stat pos-product-stat-stock' + (isOutOfStock ? ' text-danger' : '') + '">'
            + '        <span>Available</span>'
            + '        <strong class="product-available-stock">' + stock + '</strong>'
            + '      </div>'
            + '    </div>'
            + '    ' + (discountText ? '<div class="product-discount-banner pos-product-discount"><small><i class="ti tabler-discount-2"></i> ' + escape(discountText) + '</small></div>' : '')
            + '    <label class="pos-product-qty-label">Quantity</label>'
            + '    <div class="pos-product-qty-control">'
            + '      <button class="product-qty-minus-btn" type="button" aria-label="Decrease quantity"' + (isOutOfStock ? ' disabled' : '') + '><i class="ti tabler-minus"></i></button>'
            + '      <input type="number" min="1" step="1" class="product-qty-input input-group-text" value="' + (isOutOfStock ? '0' : '1') + '" aria-label="Quantity"' + (isOutOfStock ? ' disabled' : '') + ' />'
            + '      <button class="product-qty-plus-btn" type="button" aria-label="Increase quantity"' + (isOutOfStock ? ' disabled' : '') + '><i class="ti tabler-plus"></i></button>'
            + '    </div>'
            +      renderAddToCartButtonHtml(isOutOfStock, true)
            + (isOutOfStock
                ? '    <button type="button" class="btn btn-link pos-product-clear-btn opacity-0 pe-none" aria-hidden="true" tabindex="-1"><i class="ti tabler-refresh"></i><span>Clear Selection</span></button>'
                : '    <button type="button" class="btn btn-link pos-product-clear-btn btn-clear-qty">'
                + '      <i class="ti tabler-refresh"></i><span>Clear Selection</span>'
                + '    </button>'
              )
            + '  </div>'
            + '</div>';
    }

    function renderCards($container, items, emptyMessage) {
        if (!items || items.length === 0) {
            $container.html(
                '<div class="col-12 text-center py-5">'
                + '<i class="icon-base ti tabler-package-off" style="font-size:3rem;color:#ccc;"></i>'
                + '<p class="text-muted mt-2 mb-0">' + emptyMessage + '</p>'
                + '</div>'
            );
            return;
        }
        $container.html(items.map(buildCard).join(''));
    }

    function renderProductDetailCards($container, items, emptyMessage) {
        if (!items || items.length === 0) {
            $container.html(
                '<div class="col-12 text-center py-5">'
                + '<i class="icon-base ti tabler-package-off" style="font-size:3rem;color:#ccc;"></i>'
                + '<p class="text-muted mt-2 mb-0">' + emptyMessage + '</p>'
                + '</div>'
            );
            return;
        }
        $container.html(items.map(buildPosProductCard).join(''));
    }

    function showLoading($container) {
        var inlineLoader = window.AppLoader && typeof window.AppLoader.inline === 'function'
            ? window.AppLoader.inline('Loading...', 'app-loader-spinner-md')
            : '<div class="spinner-border text-primary" role="status"></div><p class="text-muted mt-2 mb-0">Loading...</p>';

        $container.html(
            '<div class="col-12 text-center py-5">'
            + inlineLoader
            + '</div>'
        );
    }

    // ─── View switching ────────────────────────────────────────────────

    function showProductDetail() {
        $catalogView.addClass('d-none');
        $searchView.addClass('d-none');
        $('.catalog-header').addClass('d-none');
        $productView.removeClass('d-none');
    }

    function showCatalog() {
        $catalogView.removeClass('d-none');
        $searchView.addClass('d-none');
        $('.catalog-header').removeClass('d-none');
        $productView.addClass('d-none');
    }

    function showSearchResults() {
        $catalogView.addClass('d-none');
        $searchView.removeClass('d-none');
        $('.catalog-header').removeClass('d-none');
        $productView.addClass('d-none');
    }

    function updateHeader() {
        const top = navStack[navStack.length - 1];
        if (!top || top.level === 'categories') {
            $title.text('Categories');
            $backBtn.addClass('d-none');
        } else {
            $title.text(top.meta.name || (top.level === 'subCategories' ? 'Sub Categories' : 'Products'));
            $backBtn.removeClass('d-none');
        }
    }

    // ─── Loaders for each level ────────────────────────────────────────

    function loadCategories(q) {
        showLoading($grid);
        Catalog.getAllCategories(q).done(function (res) {
            renderCards($grid, res.data || [], 'No categories found.');
        }).fail(function () {
            renderCards($grid, [], 'Failed to load categories.');
        });
    }

    $(document).on('product:created', function () {
        const top = navStack[navStack.length - 1];
        const query = $searchInput.val() || '';

        if (!top || top.level === 'categories') {
            loadCategories(query);
        } else if (top.level === 'subCategories') {
            loadSubCategories(top.meta.id, query);
        } else if (top.level === 'products') {
            loadProducts(top.meta.id, query);
        }
    });

    function loadSubCategories(categoryId, q) {
        showLoading($grid);
        Catalog.getSubCategories({ categoryId: categoryId, q: q }).done(function (res) {
            renderCards($grid, res.data || [], 'No sub categories found.');
        }).fail(function () {
            renderCards($grid, [], 'Failed to load sub categories.');
        });
    }

    function loadProducts(subCategoryId, q) {
        showLoading($grid);
        Catalog.getProducts({ subCategoryId: subCategoryId, q: q }).done(function (res) {
            const products = res.data || [];
            currentProducts = products; // Store for detail view

            // Directly open product detail view for the first product
            // Skip the intermediate product cards step
            if (products.length > 0) {
                const product = products[0];
                openProductDetail({
                    id: product.id,
                    name: product.name,
                    price: product.sale_price || 0,
                    sale_price: product.sale_price || 0,
                    sku: product.sku || '',
                    barcode: product.barcode || '',
                    current_stock: product.current_stock || 0,
                    track_inventory: Boolean(product.track_inventory),
                    image_url: product.image_url || '',
                    discount: product.discount || null,
                    tax_percentage: product.tax_percentage || 0,
                    service_id: product.service_id || null,
                    service: product.service || null,
                });
            } else {
                renderCards($grid, [], 'No products found.');
            }
        }).fail(function () {
            renderCards($grid, [], 'Failed to load products.');
        });
    }

    function loadCurrentLevel(q) {
        const top = navStack[navStack.length - 1];
        if (!top || top.level === 'categories') {
            loadCategories(q);
        } else if (top.level === 'subCategories') {
            loadSubCategories(top.meta.id, q);
        } else if (top.level === 'products') {
            loadProducts(top.meta.id, q);
        }
    }

    // ─── Card click → drill down ───────────────────────────────────────

    $(document).on('click', '.catalog-card', function (e) {
        // If clicking on product detail card controls, don't open detail view
        if ($(e.target).closest('.product-detail-card').length && !$(e.target).hasClass('product-detail-card')) {
            return;
        }

        const $card = $(this);
        const type = $card.data('type');
        const id = $card.data('id');
        const name = $card.data('name');

        if (type === 'category') {
            navStack.push({ level: 'subCategories', meta: { id: id, name: name } });
            updateHeader();
            showCatalog();
            loadSubCategories(id, '');
        } else if (type === 'sub_category') {
            // Don't push to navigation stack since we're directly opening product detail
            updateHeader();
            showCatalog();
            loadProducts(id, '');
        } else if (type === 'product') {
            openProductDetail({
                id: id,
                name: name,
                price: parseFloat($card.data('price')) || 0,
                sku: $card.data('sku') || '',
                barcode: $card.data('barcode') || '',
                current_stock: parseInt($card.data('stock')) || 0,
                track_inventory: $card.attr('data-track-inventory') === '1',
                image_url: $card.attr('data-image') || '',
                discount: decodePayload($card.attr('data-discount') || ''),
                tax_percentage: parseFloat($card.attr('data-tax-percentage')) || 0,
                service: decodePayload($card.attr('data-service') || ''),
            });
        }
    });


    // ─── Back button (pops nav stack) ──────────────────────────────────

    $(document).on('click', '.catalog-back-btn', function () {
        if (navStack.length === 0) return;
        navStack.pop();
        updateHeader();
        showCatalog();
        loadCurrentLevel($searchInput.val() || '');
    });

    // ─── Product detail flow ───────────────────────────────────────────

    let activeProduct = null;

    function openProductDetail(product) {
        activeProduct = product;
        $('.product-detail-title').text('Product Details');

        const $grid = $('.product-detail-grid');
        $grid.empty();

        const products = currentProducts && currentProducts.length > 0
            ? [
                product,
                ...currentProducts.filter(function (item) {
                    return String(item.id) !== String(product.id);
                })
            ]
            : [product];

        $grid.html(products.map(buildPosProductCard).join(''));
        syncVisibleProductCardCartCounts();
        showProductDetail();
    }

    $(document).on('click', '.btn-back-from-product', function () {
        activeProduct = null;
        showCatalog();
        loadCurrentLevel($searchInput.val() || '');
    });

    $(document).on('click', '.btn-clear-qty', function () {
        const $card = $(this).closest('.product-detail-card');
        const stock = parseInt($card.data('stock')) || 0;
        const track_inventory = $card.attr('data-track-inventory') === '1';
        $card.find('.product-qty-input').val(track_inventory && stock <= 0 ? 0 : 1);
    });

    $(document).on('click', '.product-qty-plus-btn', function () {
        const $card = $(this).closest('.product-detail-card');
        const $input = $card.find('.product-qty-input');
        const stock = parseInt($card.data('stock')) || 0;
        const track_inventory = $card.attr('data-track-inventory') === '1';

        if (track_inventory && stock <= 0) {
            notifyOrder('warning', 'Product is out of stock.');
            return;
        }

        const val = parseInt($input.val(), 10) || 1;

        if (!track_inventory || val < stock) {
            $input.val(val + 1);
        } else {
            notifyOrder('warning', 'Cannot exceed available stock (' + stock + ').');
        }
    });

    $(document).on('click', '.product-qty-minus-btn', function () {
        const $card = $(this).closest('.product-detail-card');
        const $input = $card.find('.product-qty-input');
        const stock = parseInt($card.data('stock')) || 0;
        const track_inventory = $card.attr('data-track-inventory') === '1';

        if (track_inventory && stock <= 0) {
            return;
        }

        const val = parseInt($input.val(), 10) || 1;
        if (val > 1) {
            $input.val(val - 1);
        }
    });

    $(document).on('change', '.product-qty-input', function () {
        const $card = $(this).closest('.product-detail-card');
        const $input = $(this);
        const stock = parseInt($card.data('stock')) || 0;
        const track_inventory = $card.attr('data-track-inventory') === '1';

        if (track_inventory && stock <= 0) {
            $input.val(0);
            return;
        }

        let val = parseInt($input.val(), 10);

        if (isNaN(val) || val < 1) {
            $input.val(1);
        } else if (track_inventory && val > stock) {
            $input.val(stock);
            notifyOrder('warning', 'Quantity capped at available stock (' + stock + ').');
        }
    });

    $(document).on('click', '.btn-add-to-cart', function () {
        const $btn = $(this);
        if ($btn.is(':disabled') || $btn.hasClass('disabled')) {
            return;
        }
        const $card = $btn.closest('.product-detail-card');
        const id = $card.data('id');
        const name = $card.data('name');
        const price = parseFloat($card.data('price')) || 0;
        const sku = $card.data('sku') || '';
        const barcode = $card.data('barcode') || '';
        const stock = parseInt($card.data('stock')) || 0;
        const track_inventory = $card.attr('data-track-inventory') === '1';
        const image_url = $card.attr('data-image') || '';
        const discount = decodePayload($card.attr('data-discount') || '');
        const tax_percentage = parseFloat($card.attr('data-tax-percentage')) || 0;
        const service = decodePayload($card.attr('data-service') || '');
        const qty = parseInt($card.find('.product-qty-input').val(), 10) || 1;

        if (track_inventory && stock <= 0) {
            notifyOrder('error', 'Product is out of stock.');
            return;
        }

        if (track_inventory && qty > stock) {
            notifyOrder('error', 'Insufficient stock. Available: ' + stock);
            return;
        }

        addToCart({
            id: id,
            name: name,
            price: price,
            sale_price: price,
            sku: sku,
            barcode: barcode,
            current_stock: stock,
            track_inventory: track_inventory,
            image_url: image_url,
            discount: discount,
            tax_percentage: tax_percentage,
            service: service
        }, qty);
    });

    // ─── Cart (database-backed draft) ──────────────────────────────────

    function linkedServiceSnapshot(service) {
        if (!service || !service.id) {
            return null;
        }

        return {
            id: service.id,
            name: service.name || service.text || '',
            text: service.text || service.name || '',
            code: service.code || service.slug || '',
            slug: service.slug || service.code || '',
            category_name: service.category_name || '',
            standard_price: serviceStandardPrice(service),
            tax_percentage: taxPercentage(service)
        };
    }

    function ensureOrderServiceFromProduct(product) {
        const snapshot = linkedServiceSnapshot(product ? product.service : null);

        if (!snapshot) {
            return false;
        }

        const order = ensureActiveOrder();
        order.serviceFees = orderServiceFees(order);

        const serviceKey = String(snapshot.id);
        const alreadyAdded = order.serviceFees.some(function (fee) {
            return serviceFeeServiceKey(fee) === serviceKey;
        });

        if (alreadyAdded) {
            return false;
        }

        // Order-only snapshot: edits here never update the catalog service record.
        order.serviceFees.push({
            service: {
                id: snapshot.id,
                name: snapshot.name,
                text: snapshot.text || snapshot.name,
                code: snapshot.code || snapshot.slug || '',
                slug: snapshot.slug || snapshot.code || '',
                category_name: snapshot.category_name || '',
                standard_price: snapshot.standard_price,
                tax_percentage: snapshot.tax_percentage
            },
            title: snapshot.name || 'Service',
            amount: Number(snapshot.standard_price) || 0,
            tax_percentage: snapshot.tax_percentage,
            source: 'product',
            source_product_id: product.id || null
        });

        return true;
    }

    function addToCart(product, qty) {
        const cart = ensureActiveOrder().items;
        const existing = cart.find(function (i) { return i.id === product.id; });
        const stock = parseInt(product.current_stock) || 0;
        const track_inventory = product.track_inventory;

        if (existing) {
            const nextQty = existing.qty + qty;
            if (track_inventory && nextQty > stock) {
                notifyOrder('error', 'Cannot exceed available stock (' + stock + ').');
                return;
            }
            existing.qty = nextQty;
            existing.discount = product.discount || existing.discount || null;
            existing.tax_percentage = product.tax_percentage || existing.tax_percentage || 0;
            existing.current_stock = stock;
            existing.track_inventory = track_inventory;
        } else {
            if (track_inventory && qty > stock) {
                notifyOrder('error', 'Cannot exceed available stock (' + stock + ').');
                return;
            }
            cart.push({
                id: product.id,
                name: product.name,
                price: product.price,
                qty: qty,
                discount: product.discount || null,
                tax_percentage: product.tax_percentage || 0,
                current_stock: stock,
                track_inventory: track_inventory
            });
        }

        ensureOrderServiceFromProduct(product);
        renderCart();
        renderServiceFeeLines();
        scheduleDraftCartSave();
    }

    function removeFromCart(productId) {
        const cart = currentCart();
        const idx = cart.findIndex(function (i) { return i.id === productId; });
        if (idx >= 0) cart.splice(idx, 1);
        renderCart();
        scheduleDraftCartSave();
    }

    function changeQty(productId, delta) {
        const cart = currentCart();
        const item = cart.find(function (i) { return i.id === productId; });
        if (!item) return;

        const stock = parseInt(item.current_stock) || 0;
        const track_inventory = item.track_inventory;
        const nextQty = item.qty + delta;

        if (delta > 0 && track_inventory && nextQty > stock) {
            notifyOrder('warning', 'Cannot exceed available stock (' + stock + ').');
            return;
        }

        item.qty = Math.max(1, nextQty);
        renderCart();
        scheduleDraftCartSave();
    }

    function roundMoney(amount) {
        return Math.round((Number(amount) || 0) * 100) / 100;
    }

    function isTruthyFlag(value) {
        return !(value === false || value === 0 || value === '0');
    }

    function discountType(discount) {
        return discount ? (discount.discount_type || discount.type || '') : '';
    }

    function discountMaxAmount(discount) {
        if (!discount) return null;

        if (discount.max_discount_amount !== undefined && discount.max_discount_amount !== null) {
            return discount.max_discount_amount;
        }

        return discount.max_amount !== undefined ? discount.max_amount : null;
    }

    function discountIsUsable(discount, appliesTo) {
        if (!discount || !isTruthyFlag(discount.is_active)) {
            return false;
        }

        if (appliesTo && discount.applies_to && discount.applies_to !== appliesTo) {
            return false;
        }

        const now = new Date();
        const startsAt = discount.starts_at ? new Date(discount.starts_at) : null;
        const endsAt = discount.ends_at ? new Date(discount.ends_at) : null;

        if (startsAt && !Number.isNaN(startsAt.getTime()) && startsAt > now) {
            return false;
        }

        if (endsAt && !Number.isNaN(endsAt.getTime()) && endsAt < now) {
            return false;
        }

        return true;
    }

    function calculateDiscountAmount(type, value, baseAmount, quantity, fixedPerUnit, maxAmount) {
        const base = Number(baseAmount) || 0;
        const discountValue = Number(value) || 0;

        if (base <= 0 || discountValue <= 0) {
            return 0;
        }

        let amount = 0;

        if (type === 'percentage') {
            amount = base * Math.min(discountValue, 100) / 100;
        } else if (type === 'fixed') {
            amount = discountValue * (fixedPerUnit ? Math.max(Number(quantity) || 1, 1) : 1);
        }

        if (maxAmount !== null && maxAmount !== undefined && maxAmount !== '') {
            amount = Math.min(amount, Math.max(Number(maxAmount) || 0, 0));
        }

        return roundMoney(Math.min(Math.max(amount, 0), base));
    }

    function discountLabel(discount) {
        if (!discount) return '';

        const value = Number(discount.value) || 0;
        const valueLabel = discountType(discount) === 'percentage'
            ? value.toFixed(2).replace(/\.00$/, '') + '%'
            : formatMoney(value);

        return (discount.name || 'Item Discount') + ' (' + valueLabel + ')';
    }

    function formatPercentage(value) {
        return (Number(value) || 0).toFixed(2).replace(/\.?0+$/, '');
    }

    function serviceName(service) {
        if (!service) return '';

        return String(service.name || service.text || '').trim();
    }

    function serviceStandardPrice(service) {
        return roundMoney(service ? service.standard_price : 0);
    }

    function taxPercentage(source) {
        const value = Number(source ? source.tax_percentage : 0) || 0;

        return Math.max(value, 0);
    }

    function serviceFeeServiceKey(serviceFee) {
        const service = serviceFee && serviceFee.service ? serviceFee.service : null;
        const id = service && service.id !== undefined
            ? service.id
            : (serviceFee && serviceFee.service_id !== undefined ? serviceFee.service_id : null);

        return id === null || id === undefined ? '' : String(id);
    }

    function normalizedServiceFeeLine(serviceFee) {
        const service = serviceFee && serviceFee.service ? serviceFee.service : null;
        const rawTitle = serviceFee && serviceFee.title ? String(serviceFee.title).trim() : '';
        const amount = roundMoney(serviceFee ? serviceFee.amount : 0);
        const percentage = roundMoney(serviceFee ? serviceFee.percentage : 0);
        const type = serviceFee && serviceFee.type ? serviceFee.type : (percentage > 0 && amount <= 0 ? 'percentage' : 'fixed');

        return {
            service: service,
            title: rawTitle || serviceName(service) || 'Service Fee',
            amount: amount > 0 ? amount : 0,
            percentage: percentage > 0 ? percentage : 0,
            type: type === 'percentage' ? 'percentage' : 'fixed',
            tax_percentage: serviceFee && serviceFee.tax_percentage !== undefined
                ? taxPercentage(serviceFee)
                : taxPercentage(service)
        };
    }

    function normalizedServiceFees(serviceFees) {
        const fees = Array.isArray(serviceFees)
            ? serviceFees
            : (serviceFees && serviceFees.amount ? [serviceFees] : []);

        return fees
            .map(normalizedServiceFeeLine)
            .filter(function (fee) {
                return fee.amount > 0 || fee.percentage > 0 || serviceFeeServiceKey(fee) !== '';
            });
    }

    function orderServiceFees(order) {
        if (!order) return [];

        if (Array.isArray(order.serviceFees)) {
            return order.serviceFees;
        }

        return order.serviceFee && order.serviceFee.amount ? [order.serviceFee] : [];
    }

    function orderAppliedCard(order, type) {
        return order && order.appliedCards ? (order.appliedCards[type] || null) : null;
    }

    function cardIsEligible(card, order, totals) {
        if (!card || !order) return false;

        const minimumSpend = roundMoney(card.minimum_spend || 0);
        if (totals.orderSubtotal + 0.001 < minimumSpend) return false;

        const linkedProductIds = Array.isArray(card.product_ids) && card.product_ids.length
            ? card.product_ids
            : (card.product_id ? [card.product_id] : []);

        if (linkedProductIds.length) {
            return linkedProductIds.some(function (productId) {
                return order.items.some(function (item) {
                    return String(item.id) === String(productId);
                });
            });
        }

        return true;
    }

    function cardIneligibleMessage(card, order, totals) {
        if (!card || !order) {
            return 'Start or select an order before applying a card.';
        }

        const minimumSpend = roundMoney(card.minimum_spend || 0);
        if (totals.orderSubtotal + 0.001 < minimumSpend) {
            return 'This card requires a minimum spend of ' + formatMoney(minimumSpend) + '.';
        }

        const linkedProductIds = Array.isArray(card.product_ids) && card.product_ids.length
            ? card.product_ids
            : (card.product_id ? [card.product_id] : []);

        if (linkedProductIds.length) {
            return 'Add at least one linked product to the cart before applying this card.';
        }

        return 'This card is not eligible for the current order.';
    }

    function cardPayloadFromOption($option) {
        const productIdsAttr = String($option.attr('data-product-ids') || '').trim();

        return {
            id: Number($option.attr('data-card-id') || $option.data('card-id')) || 0,
            product_id: $option.attr('data-product-id') || $option.data('product-id') || null,
            product_ids: productIdsAttr
                ? productIdsAttr.split(',').map(function (id) { return id.trim(); }).filter(Boolean)
                : [],
            minimum_spend: Number($option.attr('data-minimum-spend') || $option.data('minimum-spend')) || 0,
            value: Number($option.attr('data-card-value') || $option.data('card-value')) || 0,
            discount_type: $option.attr('data-discount-type') || $option.data('discount-type') || null,
            name: String($option.attr('data-card-name') || $option.data('card-name') || ''),
            type: String($option.attr('data-card-type') || $option.data('card-type') || '')
        };
    }

    function syncOrderCardDrawers() {
        const order = getActiveOrder();
        const totals = totalsForOrder(order);

        ['discount', 'gift', 'reward'].forEach(function (type) {
            const applied = orderAppliedCard(order, type);
            const $list = $('.order-card-list[data-card-type="' + type + '"]');

            $list.find('.order-card-option').each(function () {
                const $option = $(this);
                const card = cardPayloadFromOption($option);
                const eligible = cardIsEligible(card, order, totals);

                $option.toggleClass('is-ineligible', !eligible);
                $option.find('.order-card-radio')
                    .prop('disabled', !eligible)
                    .prop('checked', eligible && !!applied && String(applied.id) === String(card.id));
            });
        });
    }

    function giftCardAmountForOrder(order, totals) {
        const card = orderAppliedCard(order, 'gift');

        if (!cardIsEligible(card, order, totals)) return 0;

        return roundMoney(Math.min(Number(card.value) || 0, totals.total));
    }

    function creditMinRedeemBalance() {
        return roundMoney(window.orderSettings?.creditMinRedeemBalance ?? 50);
    }

    function customerCreditBalance(order) {
        if (!order || !order.customer) return 0;

        const balance = order.customer.credit_balance;
        if (balance === undefined || balance === null || balance === '') return 0;

        return roundMoney(balance);
    }

    function storeCreditIsUnlocked(order) {
        return customerCreditBalance(order) + 0.001 >= creditMinRedeemBalance();
    }

    function storeCreditAppliedForOrder(order, totals) {
        if (!order || !storeCreditIsUnlocked(order)) return 0;

        const giftAmount = giftCardAmountForOrder(order, totals);
        const maxCredit = roundMoney(Math.max(totals.total - giftAmount, 0));
        const requested = roundMoney(order.creditsApplied || 0);

        return roundMoney(Math.min(requested, customerCreditBalance(order), maxCredit));
    }

    function serviceFeeLabel(serviceFee) {
        const normalized = normalizedServiceFeeLine(serviceFee);

        if (normalized.type === 'percentage' && normalized.percentage > 0) {
            return normalized.title + ' (' + formatPercentage(normalized.percentage) + '%)';
        }

        return normalized.title;
    }

    function serviceFeesLabel(serviceFees) {
        const fees = normalizedServiceFees(serviceFees);

        if (fees.length === 1) {
            return serviceFeeLabel(fees[0]);
        }

        return fees.length > 1 ? 'Service Fees (' + fees.length + ')' : 'Service Fee';
    }

    function serviceFeeSummaryTitle(serviceFees) {
        return normalizedServiceFees(serviceFees).length > 1 ? 'Service Fees' : 'Service Fee';
    }

    function servicePriceSummaryTitle(serviceFees) {
        const pricedServices = normalizedServiceFees(serviceFees).filter(function (fee) {
            return serviceStandardPrice(fee.service) > 0;
        });

        return pricedServices.length > 1 ? 'Service Prices' : 'Service Price';
    }

    function discountGroupLabel(group) {
        if (!group) return '';
        if (group.label) return group.label;

        const value = Number(group.value) || 0;
        const valueLabel = group.type === 'percentage'
            ? formatPercentage(value) + '%'
            : formatMoney(value);

        return (group.name || 'Customer Discount') + ' (' + valueLabel + ')';
    }

    function customerDiscountMessage(order, totals) {
        const customer = order ? order.customer : null;

        if (!customer) return '';

        const messages = [];
        const customerDiscount = customer.discount || null;

        if (discountIsUsable(customerDiscount, 'customer_profile')) {
            const appliedAmount = totals ? totals.customerDiscount : 0;
            messages.push(
                discountLabel(customerDiscount)
                + (appliedAmount > 0 ? ' applied -' + formatMoney(appliedAmount) : ' selected')
            );
        }

        const group = customer.discount_group || null;
        if (group && isTruthyFlag(group.is_active)) {
            const appliedAmount = totals ? totals.customerGroupDiscount : 0;
            const minLimit = roundMoney(group.min_limit || 0);
            const eligibleBase = totals
                ? roundMoney(Math.max(totals.orderSubtotal - totals.itemDiscount - totals.customerDiscount, 0))
                : 0;
            let label = discountGroupLabel(group);

            if (appliedAmount > 0) {
                label += ' applied -' + formatMoney(appliedAmount);
            } else if (minLimit > 0 && eligibleBase > 0 && eligibleBase < minLimit) {
                label += ' available at ' + formatMoney(minLimit);
            } else if (minLimit > 0) {
                label += ' (min ' + formatMoney(minLimit) + ')';
            }

            messages.push(label);
        }

        return messages.join(' | ');
    }

    function renderCustomerDiscountBanner() {
        const $banner = $('.customer-discount-banner');

        if (!$banner.length) return;

        $banner.addClass('d-none').empty();
    }

    function orderDiscountEmptyHtml() {
        return ''
            + '<div class="text-center py-5 border rounded-3 bg-light bg-opacity-50">'
            + '<span class="text-muted small">No customer or product discounts on this order</span>'
            + '</div>';
    }

    function renderDiscountDrawer() {
        const $lines = $('#order_discount_lines');

        if (!$lines.length) return;

        const order = getActiveOrder();
        const totals = totalsForOrder(order);
        const rows = [];

        (order ? order.items : []).forEach(function (item) {
            const amount = itemDiscountAmount(item);

            if (amount <= 0) return;

            rows.push({
                type: 'Product',
                name: item.name,
                label: discountLabel(item.discount),
                amount: amount,
                muted: false
            });
        });

        const customer = order ? order.customer : null;
        const customerDiscountMessageText = customerDiscountMessage(order, totals);

        if (customerDiscountMessageText !== '') {
            rows.push({
                type: 'Customer',
                name: customer ? customer.text : '',
                label: customerDiscountMessageText,
                amount: totals.customerDiscount + totals.customerGroupDiscount,
                muted: (totals.customerDiscount + totals.customerGroupDiscount) <= 0
            });
        }

        if (rows.length === 0) {
            $lines.html(orderDiscountEmptyHtml());
            return;
        }

        $lines.html(rows.map(function (row) {
            return ''
                + '<div class="order-discount-item' + (row.muted ? ' is-muted' : '') + '">'
                + '<div class="min-w-0">'
                + '<span class="order-discount-type">' + escape(row.type) + '</span>'
                + '<span class="order-discount-name">' + escape(row.name || row.type) + '</span>'
                + '<span class="order-discount-label">' + escape(row.label) + '</span>'
                + '</div>'
                + '<strong>' + (row.amount > 0 ? '-' + escape(formatMoney(row.amount)) : 'Ready') + '</strong>'
                + '</div>';
        }).join(''));
    }

    function serviceFeeServiceId(serviceFees, totals) {
        const fees = normalizedServiceFees(serviceFees);
        const amount = roundMoney((totals ? totals.servicePrice : 0) + (totals ? totals.serviceFee : 0));

        if (amount <= 0 || fees.length === 0 || !fees[0].service || !fees[0].service.id) {
            return null;
        }

        return fees[0].service.id;
    }

    function serviceFeeDetailsPayload(serviceFees, totals) {
        const fees = normalizedServiceFees(serviceFees);
        const amount = roundMoney((totals ? totals.servicePrice : 0) + (totals ? totals.serviceFee : 0));

        if (amount <= 0 || fees.length === 0) {
            return null;
        }

        const lines = [];
        fees.forEach(function (fee) {
            const service = fee.service && fee.service.id ? fee.service : {};
            const feeAmount = serviceFeeAmountForTotals(fee, totals.productNet);

            // One charge line per order fee (matches cart totals). Always manual so
            // order-only amount/title edits are saved — backend "service" type overwrites
            // amount with live catalog standard_price.
            if (feeAmount <= 0) {
                return;
            }

            lines.push({
                type: 'manual',
                service_id: service.id || null,
                name: fee.title || serviceName(service) || 'Service Fee',
                amount: roundMoney(feeAmount)
            });
        });

        if (!lines.length) {
            return null;
        }

        return {
            title: 'Service Charges',
            type: 'service_charges',
            base_amount: roundMoney(totals.productNet),
            amount: amount,
            fees: lines
        };
    }

    function itemDiscountAmount(item) {
        const qty = Number(item.qty) || 0;
        const lineTotal = roundMoney(qty * (Number(item.price) || 0));

        if (!discountIsUsable(item.discount, 'item')) {
            return 0;
        }

        return calculateDiscountAmount(
            discountType(item.discount),
            item.discount.value,
            lineTotal,
            qty,
            true,
            discountMaxAmount(item.discount)
        );
    }

    function serviceFeeAmountForTotals(fee, baseAmount) {
        if (!fee) return 0;

        if (fee.type === 'percentage' && fee.percentage > 0) {
            return roundMoney((Number(baseAmount) || 0) * (fee.percentage / 100));
        }

        return roundMoney(fee.amount);
    }

    function taxSummaryForLines(lines, customerDiscountAmount) {
        const activeLines = (lines || []).filter(function (line) {
            return roundMoney(line.base) > 0;
        });
        const taxableBaseBeforeCustomerDiscount = roundMoney(activeLines.reduce(function (sum, line) {
            return roundMoney(sum + roundMoney(line.base));
        }, 0));
        const discountToAllocate = roundMoney(Math.min(
            Math.max(Number(customerDiscountAmount) || 0, 0),
            taxableBaseBeforeCustomerDiscount
        ));
        let remainingDiscount = discountToAllocate;

        const taxLines = activeLines.map(function (line, index) {
            const base = roundMoney(line.base);
            const isLast = index === activeLines.length - 1;
            const allocatedDiscount = isLast
                ? remainingDiscount
                : roundMoney(discountToAllocate * (base / taxableBaseBeforeCustomerDiscount));
            const safeAllocatedDiscount = roundMoney(Math.min(Math.max(allocatedDiscount, 0), base, remainingDiscount));
            const taxBase = roundMoney(Math.max(base - safeAllocatedDiscount, 0));
            const rate = taxPercentage(line);
            const taxAmount = roundMoney(taxBase * (rate / 100));

            remainingDiscount = roundMoney(Math.max(remainingDiscount - safeAllocatedDiscount, 0));

            return {
                type: line.type,
                name: line.name,
                quantity: line.quantity || 1,
                rate: rate,
                base: base,
                discount: safeAllocatedDiscount,
                taxBase: taxBase,
                tax: taxAmount
            };
        });

        return {
            base: roundMoney(taxLines.reduce(function (sum, line) {
                return roundMoney(sum + line.taxBase);
            }, 0)),
            tax: roundMoney(taxLines.reduce(function (sum, line) {
                return roundMoney(sum + line.tax);
            }, 0)),
            lines: taxLines
        };
    }

    function totalsForCart(cart, customer, serviceFees, order) {
        const totals = {
            quantity: 0,
            productSubtotal: 0,
            productNet: 0,
            subtotal: 0,
            orderSubtotal: 0,
            itemDiscount: 0,
            customerDiscount: 0,
            customerGroupDiscount: 0,
            discountCard: 0,
            discount: 0,
            servicePrice: 0,
            serviceFee: 0,
            taxBase: 0,
            tax: 0,
            taxLines: [],
            total: 0
        };
        const taxLines = [];

        (cart || []).forEach(function (item) {
            const qty = Number(item.qty) || 0;
            const lineTotal = roundMoney(qty * (Number(item.price) || 0));
            const lineDiscount = itemDiscountAmount(item);
            const netLineTotal = roundMoney(Math.max(lineTotal - lineDiscount, 0));

            totals.quantity += qty;
            totals.productSubtotal = roundMoney(totals.productSubtotal + lineTotal);
            totals.subtotal = totals.productSubtotal;

            totals.itemDiscount = roundMoney(totals.itemDiscount + lineDiscount);
            taxLines.push({
                type: 'Product',
                name: item.name,
                quantity: qty,
                base: netLineTotal,
                tax_percentage: taxPercentage(item)
            });
        });

        totals.productNet = roundMoney(Math.max(totals.productSubtotal - totals.itemDiscount, 0));

        const normalizedFees = normalizedServiceFees(serviceFees);
        normalizedFees.forEach(function (fee) {
            const feeAmount = serviceFeeAmountForTotals(fee, totals.productNet);

            if (feeAmount > 0) {
                taxLines.push({
                    type: 'Service Fee',
                    name: serviceFeeLabel(fee),
                    quantity: 1,
                    base: feeAmount,
                    tax_percentage: taxPercentage(fee)
                });
            }

            totals.serviceFee = roundMoney(totals.serviceFee + feeAmount);
        });

        totals.orderSubtotal = roundMoney(totals.productSubtotal + totals.serviceFee);

        const amountAfterItemDiscounts = roundMoney(Math.max(totals.productNet + totals.serviceFee, 0));
        const customerDiscount = customer ? customer.discount : null;

        if (discountIsUsable(customerDiscount, 'customer_profile')) {
            totals.customerDiscount = calculateDiscountAmount(
                discountType(customerDiscount),
                customerDiscount.value,
                amountAfterItemDiscounts,
                1,
                false,
                discountMaxAmount(customerDiscount)
            );
        }

        const amountAfterCustomerDiscount = roundMoney(Math.max(
            amountAfterItemDiscounts - totals.customerDiscount,
            0
        ));
        const group = customer ? customer.discount_group : null;

        if (group && isTruthyFlag(group.is_active)) {
            const minLimit = roundMoney(group.min_limit || 0);
            if (amountAfterCustomerDiscount > 0 && amountAfterCustomerDiscount >= minLimit) {
                totals.customerGroupDiscount = calculateDiscountAmount(
                    group.type,
                    group.value,
                    amountAfterCustomerDiscount,
                    1,
                    false,
                    null
                );
            }
        }

        const amountAfterGroupDiscount = roundMoney(Math.max(
            amountAfterCustomerDiscount - totals.customerGroupDiscount,
            0
        ));
        const discountCard = orderAppliedCard(order, 'discount');

        if (discountCard && cardIsEligible(discountCard, order, totals) && amountAfterGroupDiscount > 0) {
            totals.discountCard = calculateDiscountAmount(
                (discountCard.discount_type || 'percentage') === 'fixed' ? 'fixed' : 'percentage',
                discountCard.value,
                amountAfterGroupDiscount,
                1,
                false,
                null
            );
        }

        totals.discount = roundMoney(Math.min(
            totals.orderSubtotal,
            totals.itemDiscount + totals.customerDiscount + totals.customerGroupDiscount + totals.discountCard
        ));

        const orderLevelDiscount = roundMoney(
            totals.customerDiscount + totals.customerGroupDiscount + totals.discountCard
        );
        const taxSummary = taxSummaryForLines(taxLines, orderLevelDiscount);

        totals.taxBase = taxSummary.base;
        totals.tax = taxSummary.tax;
        totals.taxLines = taxSummary.lines;
        totals.total = roundMoney(Math.max(totals.orderSubtotal - totals.discount, 0) + totals.tax);

        return totals;
    }

    function totalsForOrder(order) {
        return totalsForCart(
            order ? order.items : [],
            order ? order.customer : null,
            order ? orderServiceFees(order) : [],
            order
        );
    }

    function renderCart() {
        const order = getActiveOrder();
        const cart = order ? order.items : [];
        const $tbody = $('#cart-items-tbody');
        $tbody.empty();

        if (cart.length === 0) {
            $tbody.html(
                '<tr class="empty-cart-message">'
                + '<td colspan="2" class="text-center py-5">'
                + '<p class="text-muted fw-bold mb-0">No Items Added</p>'
                + '</td></tr>'
            );
        } else {
            cart.forEach(function (item) {
                const lineTotal = roundMoney(item.price * item.qty);
                const discountAmount = itemDiscountAmount(item);
                const netLineTotal = roundMoney(Math.max(lineTotal - discountAmount, 0));
                $tbody.append(
                    '<tr data-product-id="' + escape(item.id) + '">'
                    + '<td class="p-0 text-center" style="width:40px;">'
                    + '<button type="button" class="btn btn-link text-danger p-0 border-0 btn-remove-cart-item">'
                    + '<i class="icon-base ti tabler-trash"></i></button></td>'
                    + '<td class="p-0">'
                    + '<div class="bg-label-primary bg-opacity-10 rounded-pill py-2 px-3 shadow-sm row g-0 align-items-center mb-2">'
                    + '<div class="col-5"><span class="fw-bold text-secondary small">' + escape(item.name) + '</span></div>'
                    + '<div class="col-4 text-center d-flex align-items-center justify-content-center">'
                    + '<button type="button" class="btn btn-sm p-0 border-0 text-secondary fw-light cart-qty-minus">—</button>'
                    + '<span class="mx-2 fw-bold text-dark small qty-value">' + escape(item.qty) + '</span>'
                    + '<button type="button" class="btn btn-sm p-0 border-0 text-secondary fw-light cart-qty-plus">+</button>'
                    + '</div>'
                    + '<div class="col-3 text-end"><span class="fw-bold text-primary small item-price">' + formatMoney(netLineTotal) + '</span></div>'
                    + '</div></td></tr>'
                );
            });
        }

        updateSummary();
        syncVisibleProductCardCartCounts();
        syncOrderCardDrawers();
    }

    function renderBreakdownHtml(label, amount, prefix, isDiscount) {
        const sign = isDiscount ? '-' : (prefix || '+');
        return '<div class="summary-breakdown-row">'
            + '<span class="breakdown-label">' + escape(label) + '</span>'
            + '<span class="breakdown-value ' + (isDiscount ? 'text-success' : '') + '">' + sign + escape(formatMoney(amount)) + '</span>'
            + '</div>';
    }

    function renderServiceFeeBreakdowns(options) {
        const totals = options.totals || {};
        const serviceFees = options.serviceFees || [];
        const normalizedFees = options.normalizedFees || normalizedServiceFees(serviceFees);
        const $section = $(options.sectionSelector);
        const $breakdowns = $(options.breakdownsSelector);
        const titleSuffix = options.titleSuffix || '';

        $section.toggleClass('d-none', totals.serviceFee <= 0);
        $breakdowns.empty();

        if (totals.serviceFee <= 0) {
            $breakdowns.addClass('d-none');
            return;
        }

        $(options.titleSelector).text(serviceFeeSummaryTitle(serviceFees) + titleSuffix);
        $(options.amountSelector).text('+' + formatMoney(totals.serviceFee));

        const serviceFeeItems = [];
        normalizedFees.forEach(function (fee) {
            const feeAmount = serviceFeeAmountForTotals(fee, totals.productNet);
            if (feeAmount > 0) {
                serviceFeeItems.push({
                    label: serviceFeeLabel(fee),
                    amount: feeAmount
                });
            }
        });

        if (serviceFeeItems.length > 0) {
            $breakdowns.html(serviceFeeItems.map(function (item) {
                return renderBreakdownHtml(item.label, item.amount);
            }).join('')).removeClass('d-none');
            return;
        }

        $breakdowns.addClass('d-none');
    }

    function getTaxTypeLabel(type) {
        if (type === 'Product') return 'Product Tax';
        if (type === 'Service' || type === 'Service Fee') return 'Service Tax';
        return type + ' Tax';
    }

    function updateSummary() {
        const order = getActiveOrder();
        const totals = cartTotals();
        const serviceFees = order ? orderServiceFees(order) : [];
        const normalizedFees = normalizedServiceFees(serviceFees);

        $('.summary-qty').text(totals.quantity);
        $('.summary-subtotal').text(formatMoney(totals.productSubtotal));
        $('.summary-discount-lines').toggleClass('d-none', totals.discount <= 0);
        $('.summary-discount').text('-' + formatMoney(totals.discount));

        renderServiceFeeBreakdowns({
            totals: totals,
            serviceFees: serviceFees,
            normalizedFees: normalizedFees,
            sectionSelector: '.summary-service-fee-row',
            breakdownsSelector: '.summary-service-fee-breakdowns',
            titleSelector: '.summary-service-fee-title',
            amountSelector: '.summary-service-fee'
        });

        // 3. Discount & Breakdowns
        const $discountBreakdowns = $('.summary-discount-breakdowns');
        $discountBreakdowns.empty();
        if (totals.discount > 0) {
            const discountItems = [];
            (order ? order.items : []).forEach(function (item) {
                const amount = itemDiscountAmount(item);
                if (amount > 0) {
                    discountItems.push({
                        label: item.name + ' Discount',
                        amount: amount
                    });
                }
            });

            const customer = order ? order.customer : null;
            if (totals.customerDiscount > 0 && customer && customer.discount) {
                discountItems.push({
                    label: discountLabel(customer.discount) || 'Customer Discount',
                    amount: totals.customerDiscount
                });
            }

            if (totals.customerGroupDiscount > 0 && customer && customer.discount_group) {
                discountItems.push({
                    label: discountGroupLabel(customer.discount_group) || 'Discount Group',
                    amount: totals.customerGroupDiscount
                });
            }

            if ((totals.discountCard || 0) > 0) {
                const appliedDiscountCard = orderAppliedCard(order, 'discount');
                discountItems.push({
                    label: (appliedDiscountCard && appliedDiscountCard.name) || 'Discount Card',
                    amount: totals.discountCard
                });
            }

            if (discountItems.length > 0) {
                $discountBreakdowns.html(discountItems.map(function (item) {
                    return renderBreakdownHtml(item.label, item.amount, '-', true);
                }).join('')).removeClass('d-none');
            } else {
                $discountBreakdowns.addClass('d-none');
            }
        } else {
            $discountBreakdowns.addClass('d-none');
        }

        // 4. Tax & Breakdowns
        $('.summary-tax-row').toggleClass('d-none', totals.tax <= 0);
        $('.summary-tax').text('+' + formatMoney(totals.tax));
        const $taxBreakdowns = $('.summary-tax-breakdowns');
        $taxBreakdowns.empty();
        if (totals.tax > 0) {
            const groupedTaxes = {};
            (totals.taxLines || []).forEach(function (line) {
                if (line.tax <= 0) return;
                const typeLabel = getTaxTypeLabel(line.type);
                const key = typeLabel + ' (' + formatPercentage(line.rate) + '%)';
                if (!groupedTaxes[key]) {
                    groupedTaxes[key] = 0;
                }
                groupedTaxes[key] = roundMoney(groupedTaxes[key] + line.tax);
            });

            const taxItems = Object.keys(groupedTaxes).map(function (key) {
                return {
                    label: key,
                    amount: groupedTaxes[key]
                };
            });

            if (taxItems.length > 0) {
                $taxBreakdowns.html(taxItems.map(function (item) {
                    return renderBreakdownHtml(item.label, item.amount);
                }).join('')).removeClass('d-none');
            } else {
                $taxBreakdowns.addClass('d-none');
            }
        } else {
            $taxBreakdowns.addClass('d-none');
        }

        $('.summary-total').text(formatMoney(totals.total));
        $('.btn-pay .text-warning:first').text(formatMoney(totals.total));
        syncPayButtonState(order, totals);
        renderCustomerDiscountBanner(totals);
        renderDiscountDrawer();
        refreshOrderDropdown();
    }

    function orderCanProceed(order, totals) {
        return !!(order && order.items.length > 0 && totals.orderSubtotal > 0 && !isSavingOrder);
    }

    function syncPayButtonState(order, totals) {
        // Keep Pay clickable so blocked actions can show a toast.
        // Native `disabled` swallows clicks and looks broken.
        const canPay = orderCanProceed(order, totals);

        $('.btn-pay')
            .prop('disabled', false)
            .toggleClass('is-pay-disabled', !canPay)
            .attr('aria-disabled', canPay ? 'false' : 'true');
        $('.btn-pay .small').text(isSavingOrder ? 'Saving...' : 'Pay');
        $('.btn-save-estimate').prop('disabled', !canPay);
        $('.btn-draft-print, .btn-draft-pdf, .btn-draft-share').prop('disabled', !canPay);
        $('.btn-save-invoice, .btn-save-send-invoice').prop('disabled', !canPay);
    }

    function cartTotals() {
        return totalsForOrder(getActiveOrder());
    }

    function currencySymbol() {
        return (window.appCurrencySymbol && window.appCurrencySymbol()) ||
            (window.appCurrency && window.appCurrency.symbol) ||
            '$';
    }

    function formatMoney(amount) {
        return currencySymbol() + (Number(amount) || 0).toFixed(2);
    }

    function paymentAmountValue() {
        if (paymentAmountInput === '') return 0;

        return Math.round((parseFloat(paymentAmountInput) || 0) * 100) / 100;
    }

    function paymentMethodText() {
        const labels = {
            cash: 'Cash',
            card: 'Credit/Debit Card',
            check: 'Check'
        };

        return labels[paymentMethod] || 'Select Method';
    }

    function paymentOrderNumber() {
        const order = getActiveOrder();
        if (!order) return 'Draft';

        return order.label.replace(/\s+/g, '-').toUpperCase();
    }

    function renderPaymentItems() {
        const order = getActiveOrder();
        const cart = order ? order.items : [];
        const $list = $('.payment-items-list');

        if (!$list.length) return;

        if (cart.length === 0) {
            $list.html('<div class="text-muted text-center py-5">No Items Added</div>');
            return;
        }

        const rows = cart.map(function (item) {
            const lineTotal = roundMoney(item.qty * item.price);
            const discountAmount = itemDiscountAmount(item);
            const netLineTotal = roundMoney(Math.max(lineTotal - discountAmount, 0));

            return ''
                + '<div class="payment-item-row">'
                + '<div>'
                + '<div class="payment-item-name">' + escape(item.name) + '</div>'
                + '<div class="payment-item-meta">' + escape(item.qty) + ' x ' + formatMoney(item.price) + '</div>'
                + '</div>'
                + '<div class="text-end">'
                + '<div class="fw-bold text-primary">' + formatMoney(netLineTotal) + '</div>'
                + '</div>'
                + '</div>';
        });

        $list.html(rows.join(''));
    }

    function renderPaymentScreen() {
        const order = getActiveOrder();
        const totals = cartTotals();
        const serviceFees = order ? orderServiceFees(order) : [];
        const normalizedFees = normalizedServiceFees(serviceFees);
        const amount = paymentAmountValue();
        const giftCard = orderAppliedCard(order, 'gift');
        const rewardCard = orderAppliedCard(order, 'reward');
        const discountCard = orderAppliedCard(order, 'discount');
        const giftCardAmount = giftCardAmountForOrder(order, totals);
        const discountCardAmount = roundMoney(totals.discountCard || 0);
        const discountCardEligible = discountCardAmount > 0 && cardIsEligible(discountCard, order, totals);
        const storeCreditBalance = customerCreditBalance(order);
        const storeCreditUnlocked = storeCreditIsUnlocked(order);
        const storeCreditApplied = storeCreditAppliedForOrder(order, totals);
        const amountDueAfterGiftCard = roundMoney(Math.max(totals.total - giftCardAmount, 0));
        const amountDue = roundMoney(Math.max(amountDueAfterGiftCard - storeCreditApplied, 0));
        const remaining = Math.max(amountDue - amount, 0);
        const changeDue = Math.max(amount - amountDue, 0);
        const canCheckout = orderCanProceed(order, totals);

        if (order && roundMoney(order.creditsApplied || 0) !== storeCreditApplied) {
            order.creditsApplied = storeCreditApplied;
        }

        $('.payment-order-number').text(paymentOrderNumber());
        $('.payment-total').text(formatMoney(totals.total));
        $('.payment-subtotal').text(formatMoney(totals.productSubtotal));

        $('.payment-gift-card-section').toggleClass('d-none', giftCardAmount <= 0);
        if (giftCardAmount > 0 && giftCard) {
            $('.payment-gift-card-name').text((giftCard.name || 'Gift Card') + ':');
            $('.payment-gift-card-amount').text('-' + formatMoney(giftCardAmount));
        }

        const $creditSection = $('.payment-store-credit-section');
        const $creditInput = $('.payment-store-credit-input');
        const $creditActions = $('.payment-store-credit-max, .payment-store-credit-clear');
        $creditSection.toggleClass('d-none', !storeCreditUnlocked);
        if (storeCreditUnlocked) {
            $('.payment-store-credit-balance').text(formatMoney(storeCreditBalance));

            if (!$creditInput.is(':focus')) {
                $creditInput.val(storeCreditApplied ? storeCreditApplied.toFixed(2) : '0.00');
            }
            $creditInput.prop('disabled', false).attr('max', Math.min(storeCreditBalance, amountDueAfterGiftCard));
            $creditActions.prop('disabled', false);
        } else {
            if (order) order.creditsApplied = 0;
            $creditInput.val('0.00').prop('disabled', true);
            $creditActions.prop('disabled', true);
        }

        const rewardIsEligible = cardIsEligible(rewardCard, order, totals);
        $('.payment-reward-card-section').toggleClass('d-none', !rewardIsEligible);
        if (rewardIsEligible) {
            $('.payment-reward-card-name').text((rewardCard.name || 'Reward Card') + ':');
            $('.payment-reward-card-points').text(Math.round(Number(rewardCard.value) || 0) + ' points');
        }

        $('.payment-utility-btn[data-bs-target="#offcanvasGiftCards"]').toggleClass('active', giftCardAmount > 0);
        $('.payment-utility-btn[data-bs-target="#offcanvasRewardCards"]').toggleClass('active', rewardIsEligible);
        $('[data-cart-utility="discount"]').toggleClass('is-active', discountCardEligible);
        $('[data-cart-utility="gift"]').toggleClass('is-active', giftCardAmount > 0);
        $('[data-cart-utility="reward"]').toggleClass('is-active', rewardIsEligible);

        // Service Fee & Breakdowns
        renderServiceFeeBreakdowns({
            totals: totals,
            serviceFees: serviceFees,
            normalizedFees: normalizedFees,
            sectionSelector: '.payment-service-fee-section',
            breakdownsSelector: '.payment-service-fee-breakdowns',
            titleSelector: '.payment-service-fee-title',
            amountSelector: '.payment-service-fee',
            titleSuffix: ':'
        });

        // 3. Discount & Breakdowns
        const $discountSection = $('.payment-discount-section');
        const $discountBreakdowns = $('.payment-discount-breakdowns');
        $discountSection.toggleClass('d-none', totals.discount <= 0);
        $discountBreakdowns.empty();
        if (totals.discount > 0) {
            $('.payment-discount').text('-' + formatMoney(totals.discount));

            const discountItems = [];
            (order ? order.items : []).forEach(function (item) {
                const amount = itemDiscountAmount(item);
                if (amount > 0) {
                    discountItems.push({
                        label: item.name + ' Discount',
                        amount: amount
                    });
                }
            });

            const customer = order ? order.customer : null;
            if (totals.customerDiscount > 0 && customer && customer.discount) {
                discountItems.push({
                    label: discountLabel(customer.discount) || 'Customer Discount',
                    amount: totals.customerDiscount
                });
            }

            if (totals.customerGroupDiscount > 0 && customer && customer.discount_group) {
                discountItems.push({
                    label: discountGroupLabel(customer.discount_group) || 'Discount Group',
                    amount: totals.customerGroupDiscount
                });
            }

            if ((totals.discountCard || 0) > 0) {
                const appliedDiscountCard = orderAppliedCard(order, 'discount');
                discountItems.push({
                    label: (appliedDiscountCard && appliedDiscountCard.name) || 'Discount Card',
                    amount: totals.discountCard
                });
            }

            if (discountItems.length > 0) {
                $discountBreakdowns.html(discountItems.map(function (item) {
                    return renderBreakdownHtml(item.label, item.amount, '-', true);
                }).join('')).removeClass('d-none');
            } else {
                $discountBreakdowns.addClass('d-none');
            }
        } else {
            $discountBreakdowns.addClass('d-none');
        }

        // 4. Tax & Breakdowns
        const $taxSection = $('.payment-tax-section');
        const $taxBreakdowns = $('.payment-tax-breakdowns');
        $taxSection.toggleClass('d-none', totals.tax <= 0);
        $taxBreakdowns.empty();
        if (totals.tax > 0) {
            $('.payment-tax').text('+' + formatMoney(totals.tax));

            const groupedTaxes = {};
            (totals.taxLines || []).forEach(function (line) {
                if (line.tax <= 0) return;
                const typeLabel = getTaxTypeLabel(line.type);
                const key = typeLabel + ' (' + formatPercentage(line.rate) + '%)';
                if (!groupedTaxes[key]) {
                    groupedTaxes[key] = 0;
                }
                groupedTaxes[key] = roundMoney(groupedTaxes[key] + line.tax);
            });

            const taxItems = Object.keys(groupedTaxes).map(function (key) {
                return {
                    label: key,
                    amount: groupedTaxes[key]
                };
            });

            if (taxItems.length > 0) {
                $taxBreakdowns.html(taxItems.map(function (item) {
                    return renderBreakdownHtml(item.label, item.amount);
                }).join('')).removeClass('d-none');
            } else {
                $taxBreakdowns.addClass('d-none');
            }
        } else {
            $taxBreakdowns.addClass('d-none');
        }

        $('.payment-balance-due').text(formatMoney(remaining));
        $('.payment-remaining').text(formatMoney(remaining));
        $('.payment-change-due').text(formatMoney(changeDue));
        $('.payment-method-label').text(paymentMethodText());
        $('.payment-amount-display').text(paymentAmountInput === '' ? currencySymbol() : currencySymbol() + paymentAmountInput);
        $('.payment-method-btn').removeClass('active')
            .filter('[data-payment-method="' + paymentMethod + '"]')
            .addClass('active');
        $('.payment-methods').toggleClass('is-invalid', false);
        $('.btn-checkout-order')
            .prop('disabled', !canCheckout)
            .text(isSavingOrder ? 'Processing...' : 'Checkout');

        const receiptEmail = order && order.receiptEmail ? String(order.receiptEmail).trim() : '';
        $('.btn-email-receipt').toggleClass('active', !!receiptEmail);

        renderPaymentItems();
        syncOrderCardDrawers();
    }

    function openPaymentScreen() {
        saveActiveOrderMeta();
        syncCustomerSelectionFromSelect();

        const order = getActiveOrder();

        // Open payment UI immediately — do not wait on credit-balance AJAX
        // (a slow/hung dropdown request made Pay look broken).
        paymentAmountInput = '';
        paymentMethod = '';
        renderPaymentScreen();
        $('.order-entry-screen').addClass('d-none');
        $('.order-payment-screen').removeClass('d-none');

        ensureCustomerCreditBalance(order).always(function () {
            if (!$('.order-payment-screen').hasClass('d-none')) {
                renderPaymentScreen();
            }
        });
    }

    function closePaymentScreen() {
        $('.order-payment-screen').addClass('d-none');
        $('.order-entry-screen').removeClass('d-none');
    }

    function setPaymentAmount(value) {
        const normalized = String(value || '').replace(/[^0-9.]/g, '');
        const parts = normalized.split('.');

        if (parts.length > 2) return;

        const dollars = parts[0].slice(0, 7);
        const cents = parts.length === 2 ? parts[1].slice(0, 2) : null;
        paymentAmountInput = cents === null ? dollars : dollars + '.' + cents;

        if (paymentAmountInput.length > 1 && paymentAmountInput[0] === '0' && paymentAmountInput[1] !== '.') {
            paymentAmountInput = paymentAmountInput.replace(/^0+/, '') || '0';
        }

        renderPaymentScreen();
    }

    function appendPaymentKey(key) {
        if (key === 'clear') {
            paymentAmountInput = '';
            renderPaymentScreen();
            return;
        }

        if (key === 'backspace') {
            paymentAmountInput = paymentAmountInput.slice(0, -1);
            renderPaymentScreen();
            return;
        }

        if (key === '.' && paymentAmountInput.includes('.')) return;
        if (key === '.' && paymentAmountInput === '') {
            setPaymentAmount('0.');
            return;
        }

        setPaymentAmount(paymentAmountInput + key);
    }

    function validatePaymentForCheckout() {
        const totals = cartTotals();
        const order = getActiveOrder();
        const giftAmount = giftCardAmountForOrder(order, totals);
        const creditAmount = storeCreditAppliedForOrder(order, totals);
        const amountDue = roundMoney(Math.max(totals.total - giftAmount - creditAmount, 0));
        const amount = paymentAmountValue();

        if (!paymentMethod) {
            $('.payment-methods').addClass('is-invalid');
            notifyOrder('error', 'Oops! Please select a payment method.');
            return false;
        }

        if (amountDue > 0 && amount <= 0) {
            notifyOrder('error', 'Please enter the payment amount.');
            return false;
        }

        return true;
    }

    function escape(value) {
        return String(value ?? '').replace(/[&<>"']/g, function (character) {
            return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[character];
        });
    }

    function notifyOrder(type, message) {
        if (!message) return;

        if (typeof window.appNotify === 'function') {
            window.appNotify(type, message);
            return;
        }

        alert(message);
    }

    function markSelectInvalid($select, isInvalid) {
        $select.toggleClass('is-invalid', isInvalid);

        if ($select.data('select2')) {
            $select.next('.select2-container')
                .find('.select2-selection')
                .toggleClass('is-invalid', isInvalid);
        }
    }

    function clearOrderValidation() {
        markSelectInvalid($('#customer_type_filter'), false);
        markSelectInvalid($('#add_vehicle_filter'), false);
        markSelectInvalid($('#order_service_filter'), false);
    }

    function pruneBrokenServiceFees(order) {
        if (!order) return false;

        const fees = orderServiceFees(order);
        const cleanedFees = fees.filter(function (fee) {
            const amount = roundMoney(fee ? fee.amount : 0);
            const hasService = !!(fee && fee.service && fee.service.id);

            return !(amount > 0 && !hasService);
        });

        if (cleanedFees.length === fees.length) {
            return false;
        }

        order.serviceFees = cleanedFees;
        return true;
    }

    function validateOrderForSave() {
        const order = getActiveOrder();
        const $customerSelect = $('#customer_type_filter');

        clearOrderValidation();

        if (!order || order.items.length === 0) {
            notifyOrder('error', 'Please add at least one item before saving the order.');
            return false;
        }

        syncCustomerSelectionFromSelect();

        if (!order.customer || !order.customer.id) {
            markSelectInvalid($customerSelect, true);
            notifyOrder('error', 'Please select a customer before saving the order.');
            return false;
        }

        if (pruneBrokenServiceFees(order)) {
            renderServiceFeeLines();
            updateSummary();
        }

        return true;
    }

    function orderErrorMessage(xhr) {
        const response = xhr.responseJSON || {};
        const errors = response.errors || {};
        const firstField = Object.keys(errors)[0];

        if (firstField && errors[firstField] && errors[firstField][0]) {
            return errors[firstField][0];
        }

        return response.message || 'Unable to save order.';
    }

    function currentOrderPayload() {
        saveActiveOrderMeta();

        const order = getActiveOrder();
        if (!order) return null;

        const totals = cartTotals();
        if (order.items.length === 0) return null;

        const serviceFees = orderServiceFees(order);
        const serviceFeeDetails = serviceFeeDetailsPayload(serviceFees, totals);
        const giftCard = orderAppliedCard(order, 'gift');
        const rewardCard = orderAppliedCard(order, 'reward');
        const discountCard = orderAppliedCard(order, 'discount');

        return {
            order_id: order.saved_order_id || null,
            customer_id: order.customer ? order.customer.id : null,
            vehicle_id: order.vehicle ? order.vehicle.id : null,
            payment: {
                method: paymentMethod,
                amount: paymentAmountValue(),
                credits_applied: storeCreditAppliedForOrder(order, totals),
            },
            service_id: serviceFeeServiceId(serviceFees, totals),
            service_fees: serviceFeeDetails ? serviceFeeDetails.fees : [],
            service_fee_amount: roundMoney((totals.servicePrice || 0) + (totals.serviceFee || 0)),
            service_fee_details: serviceFeeDetails,
            selected_cards: {
                discount_card_id: cardIsEligible(discountCard, order, totals) ? discountCard.id : null,
                gift_card_id: cardIsEligible(giftCard, order, totals) ? giftCard.id : null,
                reward_card_id: cardIsEligible(rewardCard, order, totals) ? rewardCard.id : null
            },
            notes: order.notes || null,
            items: order.items.map(function (item) {
                return {
                    product_id: item.id,
                    quantity: item.qty
                };
            })
        };
    }

    function resetSavedOrder() {
        const savedOrderId = activeOrderId;
        const savedOrderIndex = orders.findIndex(function (order) { return order.id === savedOrderId; });

        if (savedOrderIndex >= 0) {
            orders.splice(savedOrderIndex, 1);
        }

        activeOrderId = null;
        if (orders.length > 0) {
            selectOrder(orders[0].id);
        } else {
            nextOrderNumber = 1;
            refreshOrderDropdown();
            restoreActiveOrderMeta();
            renderCart();
        }

        return persistDraftCartNow();
    }

    $(document).on('click', '.btn-remove-cart-item', function () {
        const productId = $(this).closest('tr').data('product-id');
        removeFromCart(productId);
    });

    $(document).on('click', '.cart-qty-plus', function () {
        const productId = $(this).closest('tr').data('product-id');
        changeQty(productId, 1);
    });

    $(document).on('click', '.cart-qty-minus', function () {
        const productId = $(this).closest('tr').data('product-id');
        changeQty(productId, -1);
    });

    $(document).on('click', '.btn-cancel-order', function () {
        if (invoiceMode) {
            if (invoicesIndexUrl) {
                window.location.href = invoicesIndexUrl;
            }
            return;
        }

        const order = getActiveOrder();

        if (!order) return;

        order.items.length = 0;
        order.serviceFees = [];
        clearServiceFeeForm();
        renderServiceFeeLines();
        renderCart();
        scheduleDraftCartSave();
    });

    function redirectToInvoicesListing() {
        if (invoicesIndexUrl) {
            window.location.href = invoicesIndexUrl;
        }
    }

    function saveCurrentInvoice(options) {
        options = options || {};
        const saveUrl = (window.catalogRoutes || {}).save;

        if (isSavingOrder || !validateOrderForSave()) {
            return $.Deferred().reject().promise();
        }

        if (!saveUrl) {
            notifyOrder('error', 'Order save route is missing.');
            return $.Deferred().reject().promise();
        }

        const payload = currentOrderPayload();
        if (!payload) {
            return $.Deferred().reject().promise();
        }

        payload.is_invoice = true;
        delete payload.is_estimate;
        delete payload.payment;

        const invoiceDate = ($('#invoice_date').val() || '').trim();
        payload.invoice_date = invoiceDate || new Date().toISOString().slice(0, 10);

        if (!payload.invoice_date) {
            notifyOrder('error', 'Please select an invoice date.');
            return $.Deferred().reject().promise();
        }

        isSavingOrder = true;
        updateSummary();

        return $.ajax({
            url: saveUrl,
            method: 'POST',
            data: JSON.stringify(payload),
            contentType: 'application/json',
        }).done(function (response) {
            notifyOrder('success', response.message || 'Invoice saved successfully.');

            const afterClear = function () {
                if (typeof options.onSaved === 'function') {
                    options.onSaved(response);
                }
            };

            resetSavedOrder().always(afterClear);
        }).fail(function (xhr) {
            notifyOrder('error', orderErrorMessage(xhr));
        }).always(function () {
            isSavingOrder = false;
            updateSummary();
        });
    }

    function emailSavedInvoice(orderId, email) {
        const shareUrl = routeForSavedEstimate('share', orderId);

        if (!shareUrl) {
            return $.Deferred().reject({ message: 'Invoice share route is missing.' }).promise();
        }

        return $.ajax({
            url: shareUrl,
            method: 'POST',
            data: { email: email },
        });
    }

    $(document).on('click', '.btn-save-invoice', function () {
        if (!invoiceMode) return;

        saveCurrentInvoice({
            onSaved: function () {
                setTimeout(redirectToInvoicesListing, 700);
            },
        });
    });

    function openInvoiceSaveSendModal() {
        const order = getActiveOrder();
        const email = (order && order.customer && order.customer.email) ? String(order.customer.email).trim() : '';
        const $input = $('#invoice_save_send_email');

        $input.val(email);
        const modalEl = document.getElementById('invoiceSaveSendModal');
        if (modalEl && window.bootstrap) {
            window.bootstrap.Modal.getOrCreateInstance(modalEl).show();
            setTimeout(function () {
                $input.trigger('focus').select();
            }, 200);
        }
    }

    $(document).on('click', '.btn-save-send-invoice', function () {
        if (!invoiceMode) return;
        if (isSavingOrder || !validateOrderForSave()) return;

        openInvoiceSaveSendModal();
    });

    $(document).on('submit', '#invoice-save-send-form', function (event) {
        event.preventDefault();
        if (!invoiceMode) return;

        const email = ($('#invoice_save_send_email').val() || '').trim();
        const $submit = $('.btn-submit-invoice-save-send');

        if (!email) {
            notifyOrder('error', 'An email address is required to send the invoice.');
            return;
        }

        $submit.prop('disabled', true);

        saveCurrentInvoice({
            onSaved: function (response) {
                const orderId = response.data && response.data.id;
                if (!orderId) {
                    $submit.prop('disabled', false);
                    redirectToInvoicesListing();
                    return;
                }

                emailSavedInvoice(orderId, email)
                    .done(function (shareResponse) {
                        notifyOrder('success', shareResponse.message || 'Invoice emailed successfully.');
                        const modalEl = document.getElementById('invoiceSaveSendModal');
                        if (modalEl && window.bootstrap) {
                            const instance = window.bootstrap.Modal.getInstance(modalEl);
                            if (instance) instance.hide();
                        }
                    })
                    .fail(function (xhr) {
                        notifyOrder('error', orderErrorMessage(xhr) || 'Invoice saved but email failed.');
                    })
                    .always(function () {
                        $submit.prop('disabled', false);
                        setTimeout(redirectToInvoicesListing, 800);
                    });
            },
        }).fail(function () {
            $submit.prop('disabled', false);
        });
    });

    $(document).on('click', '.add-order-btn', function (event) {
        event.preventDefault();

        const activeOrder = getActiveOrder();
        if (activeOrder && activeOrder.items.length === 0 && !activeOrder.customer && !activeOrder.vehicle) {
            selectOrder(activeOrder.id);
            return;
        }

        createOrder();
        scheduleDraftCartSave();
    });

    $(document).on('change', '#order_type_filter', function () {
        const orderId = $(this).val();
        if (orderId && orderId !== activeOrderId) {
            selectOrder(orderId);
            scheduleDraftCartSave();
        }
    });

    $(document).on('click', '.btn-pay', function (event) {
        event.preventDefault();
        event.stopPropagation();

        if (isSavingOrder) {
            return;
        }

        if (!orderCanProceed(getActiveOrder(), cartTotals())) {
            notifyOrder('error', 'Add items with a total greater than zero before paying.');
            return;
        }

        if (!validateOrderForSave()) {
            return;
        }

        openPaymentScreen();
    });

    function routeForSavedEstimate(routeKey, orderId) {
        const template = (window.catalogRoutes || {})[routeKey];

        return template ? template.replace('__ORDER_ID__', orderId) : '';
    }

    function saveCurrentEstimate(options) {
        options = options || {};
        const saveUrl = (window.catalogRoutes || {}).save;

        if (isSavingOrder || !validateOrderForSave()) {
            if (options.popup && !options.popup.closed) {
                options.popup.close();
            }

            return $.Deferred().reject().promise();
        }

        if (!saveUrl) {
            notifyOrder('error', 'Order save route is missing.');
            if (options.popup && !options.popup.closed) {
                options.popup.close();
            }

            return $.Deferred().reject().promise();
        }

        const payload = currentOrderPayload();
        if (!payload) {
            if (options.popup && !options.popup.closed) {
                options.popup.close();
            }

            return $.Deferred().reject().promise();
        }

        payload.is_estimate = true;

        isSavingOrder = true;
        updateSummary();

        return $.ajax({
            url: saveUrl,
            method: 'POST',
            data: JSON.stringify(payload),
            contentType: 'application/json',
        }).done(function (response) {
            notifyOrder('success', response.message || 'Estimate saved successfully.');
            if (options.clearDraftAfterSave) {
                const resetRequest = resetSavedOrder();
                resetRequest.always(function () {
                    if (typeof options.onSaved === 'function') {
                        options.onSaved(response);
                    }
                });
                return;
            }

            if (typeof options.onSaved === 'function') {
                options.onSaved(response);
            }
        }).fail(function (xhr) {
            notifyOrder('error', orderErrorMessage(xhr));
            if (options.popup && !options.popup.closed) {
                options.popup.close();
            }
        }).always(function () {
            isSavingOrder = false;
            updateSummary();
        });
    }

    $(document).on('click', '.btn-save-estimate', function () {
        saveCurrentEstimate({
            onSaved: function (response) {
                if (response.data && response.data.id) {
                    const showUrl = routeForSavedEstimate('show', response.data.id);
                    if (showUrl) {
                        setTimeout(function () {
                            window.location.href = showUrl;
                        }, 1000);
                    }
                }
            }
        });
    });

    $(document).on('click', '.btn-draft-print', function () {
        const popup = window.open('about:blank', '_blank');

        saveCurrentEstimate({
            popup: popup,
            onSaved: function (response) {
                const printUrl = response.data && response.data.id ? routeForSavedEstimate('print', response.data.id) : '';
                if (popup && printUrl) {
                    popup.location.href = printUrl;
                }
            }
        });
    });

    $(document).on('click', '.btn-draft-pdf', function () {
        const popup = window.open('about:blank', '_blank');

        saveCurrentEstimate({
            popup: popup,
            onSaved: function (response) {
                const pdfUrl = response.data && response.data.id ? routeForSavedEstimate('pdf', response.data.id) : '';
                if (popup && pdfUrl) {
                    popup.location.href = pdfUrl;
                }
            }
        });
    });

    $('#draft-share-form').on('submit', function (event) {
        event.preventDefault();

        const $form = $(this);
        const $submit = $form.find('.btn-submit-draft-share');
        const email = String($form.find('[name="email"]').val() || '').trim();

        if (!email || $submit.prop('disabled')) return;

        $submit.prop('disabled', true).text('Sending...');

        saveCurrentEstimate({
            onSaved: function (response) {
                const shareUrl = response.data && response.data.id ? routeForSavedEstimate('share', response.data.id) : '';
                if (!shareUrl) {
                    notifyOrder('error', 'Estimate share route is missing.');
                    $submit.prop('disabled', false).text('Send PDF');
                    return;
                }

                $.ajax({
                    url: shareUrl,
                    method: 'POST',
                    data: { email: email },
                    dataType: 'json',
                }).done(function (shareResponse) {
                    notifyOrder('success', shareResponse.message || 'Estimate PDF sent successfully.');
                    const modalEl = document.getElementById('draftShareModal');
                    if (modalEl && window.bootstrap && window.bootstrap.Modal) {
                        window.bootstrap.Modal.getOrCreateInstance(modalEl).hide();
                    }
                    $form[0].reset();
                }).fail(function (xhr) {
                    notifyOrder('error', orderErrorMessage(xhr));
                }).always(function () {
                    $submit.prop('disabled', false).text('Send PDF');
                });
            }
        }).fail(function () {
            $submit.prop('disabled', false).text('Send PDF');
        });
    });

    $(document).on('click', '.payment-back-btn', function () {
        closePaymentScreen();
    });

    $(document).on('click', '.payment-key', function () {
        const quickAmount = $(this).data('payment-quick');
        const key = $(this).data('payment-key');

        if (quickAmount !== undefined) {
            setPaymentAmount(String(quickAmount));
            return;
        }

        appendPaymentKey(String(key));
    });

    $(document).on('click', '.payment-method-btn', function () {
        paymentMethod = $(this).data('payment-method') || '';
        $('.payment-methods').removeClass('is-invalid');

        if (paymentMethod && paymentMethod !== 'cash' && paymentAmountInput === '') {
            const order = getActiveOrder();
            const totals = cartTotals();
            const amountDue = Math.max(
                totals.total
                    - giftCardAmountForOrder(order, totals)
                    - storeCreditAppliedForOrder(order, totals),
                0
            );
            setPaymentAmount(amountDue.toFixed(2));
            return;
        }

        renderPaymentScreen();
    });

    $(document).on('input change', '.payment-store-credit-input', function () {
        const order = getActiveOrder();
        if (!order || !storeCreditIsUnlocked(order)) {
            if (order) order.creditsApplied = 0;
            renderPaymentScreen();
            return;
        }

        order.creditsApplied = roundMoney($(this).val());
        scheduleDraftCartSave();
        renderPaymentScreen();
    });

    $(document).on('click', '.payment-store-credit-max', function () {
        const order = getActiveOrder();
        if (!order || !storeCreditIsUnlocked(order)) return;

        const totals = cartTotals();
        const giftAmount = giftCardAmountForOrder(order, totals);
        order.creditsApplied = roundMoney(Math.min(
            customerCreditBalance(order),
            Math.max(totals.total - giftAmount, 0)
        ));
        scheduleDraftCartSave();
        renderPaymentScreen();
    });

    $(document).on('click', '.payment-store-credit-clear', function () {
        const order = getActiveOrder();
        if (!order) return;

        order.creditsApplied = 0;
        scheduleDraftCartSave();
        renderPaymentScreen();
    });

    $(document).on('shown.bs.offcanvas', '.order-card-offcanvas', function () {
        syncOrderCardDrawers();
    });

    $(document).on('employee:card-created', function () {
        syncOrderCardDrawers();
    });

    // Dynamically prepended cards: force radio selection on card click or display specific error validation.
    $(document).on('click', '.order-card-option', function (event) {
        if ($(event.target).closest('a, button').length) {
            return;
        }

        const $option = $(this);
        const card = cardPayloadFromOption($option);
        const order = getActiveOrder();
        const totals = totalsForOrder(order);

        if ($option.hasClass('is-ineligible') || !cardIsEligible(card, order, totals)) {
            notifyOrder('warning', cardIneligibleMessage(card, order, totals));
            event.preventDefault();
            return false;
        }

        const $radio = $option.find('.order-card-radio').first();
        if (!$radio.length || $radio.prop('disabled')) {
            notifyOrder('warning', cardIneligibleMessage(card, order, totals));
            event.preventDefault();
            return false;
        }

        $radio.prop('checked', true).trigger('change');
    });

    $(document).on('click', '.apply-order-card', function () {
        const type = String($(this).data('card-type') || '');
        const order = getActiveOrder();
        const $selected = $('.order-card-list[data-card-type="' + type + '"] .order-card-radio:checked')
            .closest('.order-card-option');

        if (!order) {
            notifyOrder('warning', 'Please start or select an order first.');
            return;
        }

        if (!order.items || order.items.length === 0) {
            notifyOrder('warning', 'Please add items to cart before applying a ' + (type === 'discount' ? 'discount card' : type + ' card') + '.');
            return;
        }

        if (!$selected.length) {
            notifyOrder('warning', 'Please select a ' + (type === 'discount' ? 'discount card' : type + ' card') + ' to apply.');
            return;
        }

        const card = cardPayloadFromOption($selected);
        card.type = type;
        const totals = totalsForOrder(order);

        if (!cardIsEligible(card, order, totals)) {
            notifyOrder('warning', cardIneligibleMessage(card, order, totals));
            return;
        }

        order.appliedCards = order.appliedCards || { discount: null, gift: null, reward: null };
        order.appliedCards[type] = card;

        if (type === 'gift' && giftCardAmountForOrder(order, totals) >= totals.total && !paymentMethod) {
            paymentMethod = 'cash';
        }

        scheduleDraftCartSave();
        renderPaymentScreen();
        bootstrap.Offcanvas.getOrCreateInstance($selected.closest('.offcanvas')[0]).hide();
        notifyOrder('success', card.name + ' applied.');
    });

    $(document).on('click', '.clear-order-card', function () {
        const type = String($(this).data('card-type') || '');
        const order = getActiveOrder();

        if (!order) return;

        order.appliedCards = order.appliedCards || { discount: null, gift: null, reward: null };
        order.appliedCards[type] = null;
        $('.order-card-list[data-card-type="' + type + '"] .order-card-radio').prop('checked', false);
        scheduleDraftCartSave();
        renderPaymentScreen();
    });

    $(document).on('click', '.btn-checkout-order', function () {
        const saveUrl = (window.catalogRoutes || {}).save;

        if (isSavingOrder || !validateOrderForSave() || !validatePaymentForCheckout()) return;

        if (!saveUrl) {
            notifyOrder('error', 'Order save route is missing.');
            return;
        }

        const order = getActiveOrder();
        const receiptEmail = order && order.receiptEmail ? String(order.receiptEmail).trim() : '';
        const payload = currentOrderPayload();
        if (!payload) return;

        isSavingOrder = true;
        updateSummary();
        renderPaymentScreen();

        function releaseCheckoutLock() {
            isSavingOrder = false;
            updateSummary();
            renderPaymentScreen();
        }

        function finishCheckout(extraMessage) {
            notifyOrder('success', extraMessage || 'Order saved successfully.');
            resetSavedOrder();
            closePaymentScreen();
            releaseCheckoutLock();
        }

        $.ajax({
            url: saveUrl,
            method: 'POST',
            data: JSON.stringify(payload),
            contentType: 'application/json',
        }).done(function (response) {
            const savedOrderId = response.data && response.data.id ? response.data.id : null;
            const successMessage = response.message || 'Order saved successfully.';

            if (receiptEmail && savedOrderId) {
                const shareUrl = routeForSavedEstimate('share', savedOrderId);
                if (!shareUrl) {
                    finishCheckout(successMessage + ' Receipt email could not be sent.');
                    return;
                }

                $.ajax({
                    url: shareUrl,
                    method: 'POST',
                    data: { email: receiptEmail },
                    dataType: 'json',
                }).done(function (shareResponse) {
                    finishCheckout(shareResponse.message || ('Order saved. Receipt emailed to ' + receiptEmail + '.'));
                }).fail(function (xhr) {
                    finishCheckout(successMessage + ' ' + (orderErrorMessage(xhr) || 'Receipt email failed.'));
                });
                return;
            }

            finishCheckout(successMessage);
        }).fail(function (xhr) {
            notifyOrder('error', orderErrorMessage(xhr));
            releaseCheckoutLock();
        });
    });

    function isValidReceiptEmail(email) {
        return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email || '').trim());
    }

    function hideEmailReceiptModal() {
        const modalEl = document.getElementById('emailReceiptModal');
        if (modalEl && window.bootstrap && window.bootstrap.Modal) {
            window.bootstrap.Modal.getOrCreateInstance(modalEl).hide();
        }
    }

    $(document).on('show.bs.modal', '#emailReceiptModal', function () {
        const order = getActiveOrder();
        const $input = $('#email_receipt_email');
        const existing = order && order.receiptEmail
            ? String(order.receiptEmail).trim()
            : '';
        const customerEmail = order && order.customer && order.customer.email
            ? String(order.customer.email).trim()
            : '';

        $input.val(existing || customerEmail).removeClass('is-invalid');
    });

    $('#email-receipt-form').on('submit', function (event) {
        event.preventDefault();

        const order = getActiveOrder();
        if (!order) {
            notifyOrder('warning', 'No active order found.');
            return;
        }

        const $input = $('#email_receipt_email');
        const email = String($input.val() || '').trim();

        if (!isValidReceiptEmail(email)) {
            $input.addClass('is-invalid').focus();
            return;
        }

        $input.removeClass('is-invalid');
        order.receiptEmail = email;
        scheduleDraftCartSave();
        renderPaymentScreen();
        hideEmailReceiptModal();
        notifyOrder('success', 'Receipt will be emailed to ' + email + ' after checkout.');
    });

    $(document).on('click', '.btn-clear-email-receipt', function () {
        const order = getActiveOrder();
        if (order) {
            order.receiptEmail = null;
            scheduleDraftCartSave();
            renderPaymentScreen();
        }
        $('#email_receipt_email').val('').removeClass('is-invalid');
        hideEmailReceiptModal();
        notifyOrder('warning', 'Email receipt cancelled.');
    });

    // ─── Search (unified across categories + sub-cats + products) ──────

    function runSearch(q) {
        showLoading($('.search-categories-grid'));
        $('.search-sub-categories-grid, .search-products-grid').empty();

        Catalog.search(q).done(function (res) {
            const cats = res.categories || [];
            const subs = res.sub_categories || [];
            const prods = res.products || [];

            $('.search-categories-count').text(cats.length);
            $('.search-sub-categories-count').text(subs.length);
            $('.search-products-count').text(prods.length);

            renderCards($('.search-categories-grid'), cats, 'No categories match.');
            renderCards($('.search-sub-categories-grid'), subs, 'No sub categories match.');
            renderProductDetailCards($('.search-products-grid'), prods, 'No products match.');

            showSearchResults();
        }).fail(function () {
            renderCards($('.search-categories-grid'), [], 'Search failed.');
        });
    }

    $searchInput.on('input', function () {
        const term = $(this).val().trim();
        clearTimeout(searchTimer);

        if (term === '') {
            $searchClear.addClass('d-none');
            showCatalog();
            loadCurrentLevel('');
            return;
        }

        $searchClear.removeClass('d-none');
        searchTimer = setTimeout(function () { runSearch(term); }, 300);
    });

    $searchClear.on('click', function () {
        $searchInput.val('');
        $searchClear.addClass('d-none');
        showCatalog();
        loadCurrentLevel('');
    });

    // ─── Select2 init (matches tenant admin pattern) ───────────────────

    function parseMinResults(raw) {
        if (raw == null || raw === '') return 0;
        if (typeof raw === 'number') return raw;
        const s = String(raw).trim();
        if (s.toLowerCase() === 'infinity') return Infinity;
        const n = Number(s);
        return Number.isNaN(n) ? 0 : n;
    }

    function initSelect2() {
        const $selects = $('.select2');

        if (typeof $.fn.select2 !== 'function' || !$selects.length) {
            return;
        }

        $selects.each(function () {
            const $this = $(this);
            if ($this.data('select2')) return;
            // The product form script owns the Add Product modal Select2
            // instances, including their category/subcategory AJAX sources.
            if ($this.closest('#productModal').length) return;
            // Card create modals are initialized by cards-form.js (CardForm.initProductSelects).
            if ($this.hasClass('card-product-select')) return;

            const dropdownParentSelector = $this.data('dropdown-parent');
            if (!dropdownParentSelector && !$this.parent().hasClass('position-relative')) {
                $this.wrap('<div class="position-relative"></div>');
            }

            const ajaxUrl = $this.data('ajax-url');
            const options = {
                dropdownParent: dropdownParentSelector ? $(dropdownParentSelector) : $this.parent(),
                placeholder: $this.data('placeholder'),
                allowClear: Boolean($this.data('allow-clear')),
                minimumResultsForSearch: parseMinResults($this.data('minimum-results-for-search')),
            };

            if (
                $this.closest('.pos-order-glass').length
                || $this.closest('#offcanvasServiceFee, #offcanvasDiscount').length
            ) {
                options.dropdownCssClass = 'pos-order-select2';
            }

            if ($this.attr('id') === 'order_service_filter' && $.fn.select2.amd) {
                const Utils = $.fn.select2.amd.require('select2/utils');
                const Dropdown = $.fn.select2.amd.require('select2/dropdown');
                const DropdownSearch = $.fn.select2.amd.require('select2/dropdown/search');
                const AttachBody = $.fn.select2.amd.require('select2/dropdown/attachBody');

                options.dropdownAdapter = Utils.Decorate(
                    Utils.Decorate(Dropdown, DropdownSearch),
                    AttachBody
                );
                options.closeOnSelect = false;
            }

            if (ajaxUrl) {
                options.ajax = {
                    url: ajaxUrl,
                    dataType: 'json',
                    delay: 250,
                    data: function (params) {
                        const q = {
                            q: params.term,
                            page: params.page || 1
                        };

                        if ($this.attr('id') === 'add_vehicle_filter') {
                            q.customer_id = $('#customer_type_filter').val();
                        }

                        if ($this.attr('id') === 'order_service_filter') {
                            q.active_only = 1;
                        }

                        return q;
                    },
                    processResults: function (data) {
                        return {
                            results: data.results,
                            pagination: {
                                more: data.pagination ? data.pagination.more : false
                            }
                        };
                    },
                    cache: true
                };
            }

            $this.select2(options);
        });

        // Dependency: customer and vehicle selections belong to the active draft order.
        $('#customer_type_filter').on('select2:select', function (event) {
            const order = getActiveOrder();
            if (!order || isRestoringOrderMeta) return;

            order.customer = customerSelectionFromData(event.params.data || {});
            order.vehicle = null;
            order.creditsApplied = 0;
            setSelectSelection($(this), order.customer);
        });

        $('#customer_type_filter').on('change', function () {
            markSelectInvalid($(this), false);

            if (isRestoringOrderMeta) return;

            const order = getActiveOrder();
            if (order) {
                // Prefer the payload captured on select2:select; fall back to select read.
                if (!order.customer || !order.customer.id || String(order.customer.id) !== String($(this).val())) {
                    order.customer = readSelectSelection($(this));
                } else {
                    syncCustomerSelectionFromSelect();
                }
                order.vehicle = null;
                order.creditsApplied = 0;
            }

            const $vehicleSelect = $('#add_vehicle_filter');
            $vehicleSelect.val(null).trigger('change');
            updateSummary();
            if (!$('.order-payment-screen').hasClass('d-none')) {
                renderPaymentScreen();
            }
            scheduleDraftCartSave();
        });

        $('#add_vehicle_filter').on('change', function () {
            markSelectInvalid($(this), false);

            if (isRestoringOrderMeta) return;

            const order = getActiveOrder();
            if (order) {
                order.vehicle = readSelectSelection($(this));
            }

            scheduleDraftCartSave();
        });

        $('#order_service_filter').on('change', function () {
            const $serviceSelect = $(this);
            markSelectInvalid($serviceSelect, false);

            renderSelectedServiceFeeRows();
        });
    }

    // ─── Custom Service Fee Handlers ─────────────────────────────────────

    function selectedServiceFeeRowState() {
        const state = {};

        $('#selected_service_fee_rows .selected-service-fee-row').each(function () {
            const $row = $(this);
            const serviceId = String($row.data('service-id') || '');

            if (!serviceId) return;

            state[serviceId] = {
                title: ($row.find('.selected-service-fee-title').val() || '').trim(),
                amount: ($row.find('.selected-service-fee-amount').val() || '').trim()
            };
        });

        return state;
    }

    function serviceFeeForService(order, service) {
        if (!order || !service || !service.id) return null;

        const serviceKey = String(service.id);

        return orderServiceFees(order).find(function (fee) {
            return serviceFeeServiceKey(fee) === serviceKey;
        }) || null;
    }

    function serviceFeeRowMeta(service) {
        const meta = [];
        const standardPrice = serviceStandardPrice(service);

        if (service.code || service.slug) {
            meta.push(service.code || service.slug);
        }

        if (service.category_name) {
            meta.push(service.category_name);
        }

        if (standardPrice > 0) {
            meta.push('Standard ' + formatMoney(standardPrice));
        }

        if (taxPercentage(service) > 0) {
            meta.push('Tax ' + formatPercentage(taxPercentage(service)) + '%');
        }

        return meta.join(' - ');
    }

    function renderSelectedServiceFeeRows() {
        const $rows = $('#selected_service_fee_rows');
        if (!$rows.length) return;

        const order = getActiveOrder();
        let services = readServiceFeeSelections();

        if (!services.length && serviceFeeEditFallback && serviceFeeEditFallback.id) {
            services = [serviceFeeEditFallback];
        }

        const stagedState = Object.assign({}, selectedServiceFeeRowState(), serviceFeeRowSeed || {});
        serviceFeeRowSeed = null;

        if (services.length === 0) {
            $rows.html('<div class="selected-service-fee-empty"><span class="text-muted small">No service selected</span></div>');
            return;
        }

        $rows.html(services.map(function (service) {
            const serviceId = String(service.id);
            const existingFee = serviceFeeForService(order, service);
            const staged = stagedState[serviceId] || {};
            const title = staged.title !== undefined
                ? staged.title
                : (existingFee ? serviceFeeLabel(existingFee) : serviceName(service));
            const standardPrice = serviceStandardPrice(service);
            const amount = staged.amount !== undefined
                ? staged.amount
                : (existingFee ? roundMoney(existingFee.amount).toFixed(2) : (standardPrice > 0 ? standardPrice.toFixed(2) : ''));
            const meta = serviceFeeRowMeta(service);

            return ''
                + '<div class="selected-service-fee-row" data-service-id="' + escape(serviceId) + '">'
                + '<div class="selected-service-fee-row-header">'
                + '<div class="min-w-0">'
                + '<span class="selected-service-fee-name">' + escape(serviceName(service) || service.text || serviceId) + '</span>'
                + (meta ? '<span class="selected-service-fee-meta">' + escape(meta) + '</span>' : '')
                + '</div>'
                + '<button type="button" class="btn btn-sm btn-icon btn-text-secondary rounded-pill remove-selected-service-row" data-service-id="' + escape(serviceId) + '" title="Remove service">'
                + '<i class="ti tabler-x"></i>'
                + '</button>'
                + '</div>'
                + '<div class="selected-service-fee-fields">'
                + '<div>'
                + '<label class="form-label fw-bold small">Fee Label</label>'
                + '<input type="text" class="form-control py-2 selected-service-fee-title" value="' + escape(title) + '" placeholder="' + escape(serviceName(service) || 'Service fee') + '">'
                + '</div>'
                + '<div>'
                + '<label class="form-label fw-bold small">Service Fee Amount</label>'
                + '<div class="input-group input-group-merge">'
                + '<span class="input-group-text">' + currencySymbol() + '</span>'
                + '<input type="number" step="0.01" min="0" class="form-control py-2 selected-service-fee-amount" value="' + escape(amount) + '" placeholder="0.00">'
                + '</div>'
                + '</div>'
                + '</div>'
                + '</div>';
        }).join(''));
    }

    function readSelectedServiceFeeRows() {
        const servicesById = {};

        readServiceFeeSelections().forEach(function (service) {
            servicesById[String(service.id)] = service;
        });

        const rows = [];

        $('#selected_service_fee_rows .selected-service-fee-row').each(function () {
            const $row = $(this);
            const serviceId = String($row.data('service-id') || '');
            const service = servicesById[serviceId];

            if (!service) return;

            const amountText = ($row.find('.selected-service-fee-amount').val() || '').trim();

            rows.push({
                service: service,
                title: ($row.find('.selected-service-fee-title').val() || '').trim(),
                amountText: amountText,
                amount: parseFloat(amountText),
                $row: $row
            });
        });

        return rows;
    }

    function clearServiceFeeForm() {
        serviceFeeRowSeed = null;
        serviceFeeEditFallback = null;
        setSelectSelections($('#order_service_filter'), []);
        renderSelectedServiceFeeRows();
        markSelectInvalid($('#order_service_filter'), false);
    }

    function renderServiceFeeLines() {
        const order = getActiveOrder();
        const fees = orderServiceFees(order).map(normalizedServiceFeeLine);
        const $lines = $('#service_fee_lines');

        if (!$lines.length) return;

        if (fees.length === 0) {
            $lines.html('<div class="service-fee-empty"><span class="text-muted small">No service fees added</span></div>');
            return;
        }

        $lines.html(fees.map(function (fee, index) {
            const serviceText = serviceName(fee.service) || 'Service';

            return ''
                + '<div class="service-fee-item">'
                + '<div class="min-w-0">'
                + '<span class="service-fee-item-name">' + escape(serviceFeeLabel(fee)) + '</span>'
                + '<span class="service-fee-item-type">' + escape(serviceText) + ' · this order only</span>'
                + '</div>'
                + '<div class="d-flex align-items-center gap-1">'
                + '<span class="service-fee-item-amount">' + formatMoney(fee.amount) + '</span>'
                + '<button type="button" class="btn btn-sm btn-icon btn-text-secondary rounded-pill edit-service-fee-line" data-service-fee-index="' + index + '" title="Edit for this order">'
                + '<i class="ti tabler-edit"></i>'
                + '</button>'
                + '<button type="button" class="btn btn-sm btn-icon btn-text-secondary rounded-pill remove-service-fee-line" data-service-fee-index="' + index + '" title="Remove from this order">'
                + '<i class="ti tabler-trash text-danger"></i>'
                + '</button>'
                + '</div>'
                + '</div>';
        }).join(''));
    }

    function fillServiceFeeForm() {
        clearServiceFeeForm();
        renderServiceFeeLines();
    }

    function syncServiceFeeFromForm(options) {
        options = options || {};

        const order = ensureActiveOrder();

        const services = readServiceFeeSelections();
        const rows = readSelectedServiceFeeRows();
        const hasAnyFeeInput = services.length > 0;

        if (!hasAnyFeeInput) {
            return true;
        }

        if (services.length === 0) {
            if (options.notify) {
                markSelectInvalid($('#order_service_filter'), true);
                notifyOrder('error', 'Please select at least one service before applying the service fee.');
            }

            return false;
        }

        let invalidRow = null;

        rows.forEach(function (row) {
            row.$row.removeClass('is-invalid');
            row.$row.find('.selected-service-fee-amount').removeClass('is-invalid');
        });

        rows.some(function (row) {
            if (isNaN(row.amount) || row.amount <= 0) {
                invalidRow = row;
                return true;
            }

            return false;
        });

        if (invalidRow) {
            invalidRow.$row.addClass('is-invalid');
            invalidRow.$row.find('.selected-service-fee-amount').addClass('is-invalid');

            if (options.notify) {
                notifyOrder('error', 'Please enter a valid fee amount for each selected service.');
                invalidRow.$row.find('.selected-service-fee-amount').trigger('focus');
            }

            return false;
        }

        order.serviceFees = orderServiceFees(order);
        rows.forEach(function (row) {
            const nextFee = {
                service: row.service,
                title: row.title || serviceName(row.service) || 'Service Fee',
                amount: roundMoney(row.amount),
                tax_percentage: taxPercentage(row.service)
            };
            const serviceKey = serviceFeeServiceKey(nextFee);
            const existingIndex = order.serviceFees.findIndex(function (fee) {
                return serviceFeeServiceKey(fee) === serviceKey;
            });

            if (existingIndex >= 0) {
                const previous = order.serviceFees[existingIndex] || {};
                if (previous.source && !nextFee.source) {
                    nextFee.source = previous.source;
                }
                if (previous.source_product_id && !nextFee.source_product_id) {
                    nextFee.source_product_id = previous.source_product_id;
                }
                order.serviceFees.splice(existingIndex, 1, nextFee);
            } else {
                order.serviceFees.push(nextFee);
            }
        });

        clearServiceFeeForm();
        renderServiceFeeLines();

        return true;
    }

    $(document).on('click', '#apply_custom_service_fee', function () {
        ensureActiveOrder();

        if (!syncServiceFeeFromForm({ notify: true, requireAmount: true })) return;

        renderCart();
        scheduleDraftCartSave();
    });

    $(document).on('click', '#remove_custom_service_fee', function () {
        clearServiceFeeForm();
        renderServiceFeeLines();
    });

    $(document).on('input', '.selected-service-fee-title, .selected-service-fee-amount', function () {
        const $row = $(this).closest('.selected-service-fee-row');

        $row.removeClass('is-invalid');
        $row.find('.selected-service-fee-amount').removeClass('is-invalid');
    });

    $(document).on('click', '.remove-selected-service-row', function () {
        const serviceId = String($(this).data('service-id') || '');
        const services = readServiceFeeSelections().filter(function (service) {
            return String(service.id) !== serviceId;
        });

        setSelectSelections($('#order_service_filter'), services);
        renderSelectedServiceFeeRows();
    });

    $(document).on('click', '.remove-service-fee-line', function () {
        const order = getActiveOrder();
        if (!order) return;

        const index = Number($(this).data('service-fee-index'));
        order.serviceFees = orderServiceFees(order);

        if (!Number.isNaN(index) && index >= 0) {
            order.serviceFees.splice(index, 1);
        }

        renderServiceFeeLines();
        renderCart();
        scheduleDraftCartSave();
    });

    function applyPendingServiceFeeEdit(edit) {
        if (!edit || !edit.service || !edit.service.id) {
            return;
        }

        const service = Object.assign({}, edit.service, {
            text: edit.service.text || edit.service.name || String(edit.service.id),
            name: edit.service.name || edit.service.text || String(edit.service.id)
        });
        const serviceId = String(service.id);

        serviceFeeEditFallback = service;
        serviceFeeRowSeed = {};
        serviceFeeRowSeed[serviceId] = {
            title: edit.title || service.name || 'Service',
            amount: edit.amount
        };

        setSelectSelections($('#order_service_filter'), [service], { silent: true });
        if ($('#order_service_filter').data('select2')) {
            $('#order_service_filter').trigger('change');
        }

        renderSelectedServiceFeeRows();

        const $row = $('#selected_service_fee_rows .selected-service-fee-row').filter(function () {
            return String($(this).data('service-id')) === serviceId;
        }).first();

        if ($row.length) {
            $row.find('.selected-service-fee-title').val(edit.title || service.name || 'Service');
            $row.find('.selected-service-fee-amount').val(edit.amount);
            window.setTimeout(function () {
                $row.find('.selected-service-fee-amount').trigger('focus').trigger('select');
            }, 80);
        }

        renderServiceFeeLines();
    }

    function openOrderServiceFeeEditor(index) {
        const order = getActiveOrder();
        if (!order) return;

        const fees = orderServiceFees(order).map(normalizedServiceFeeLine);
        const fee = fees[index];

        if (!fee || !fee.service || !fee.service.id) {
            notifyOrder('error', 'Unable to edit this service on the order.');
            return;
        }

        const snapshot = linkedServiceSnapshot(fee.service);
        if (!snapshot) {
            notifyOrder('error', 'Unable to edit this service on the order.');
            return;
        }

        const edit = {
            service: snapshot,
            title: fee.title || serviceFeeLabel(fee),
            amount: roundMoney(fee.amount).toFixed(2)
        };

        const offcanvasEl = document.getElementById('offcanvasServiceFee');
        if (!offcanvasEl || !window.bootstrap || !window.bootstrap.Offcanvas) {
            return;
        }

        const instance = window.bootstrap.Offcanvas.getOrCreateInstance(offcanvasEl);
        const alreadyOpen = offcanvasEl.classList.contains('show');

        if (alreadyOpen) {
            applyPendingServiceFeeEdit(edit);
            return;
        }

        pendingServiceFeeEdit = edit;
        instance.show();
    }

    $(document).on('click', '.edit-service-fee-line', function (event) {
        event.preventDefault();
        event.stopPropagation();
        const index = Number($(this).data('service-fee-index'));
        openOrderServiceFeeEditor(index);
    });

    // ─── Boot ──────────────────────────────────────────────────────────

    $(function () {
        navStack.push({ level: 'categories', meta: {} });
        updateHeader();
        showCatalog();
        loadCategories('');
        initSelect2();

        $('#offcanvasServiceFee').on('show.bs.offcanvas shown.bs.offcanvas', function (event) {
            if (!pendingServiceFeeEdit) {
                if (event.type === 'show') {
                    fillServiceFeeForm();
                }
                return;
            }

            const edit = pendingServiceFeeEdit;
            pendingServiceFeeEdit = null;
            applyPendingServiceFeeEdit(edit);
        });
        $('#offcanvasDiscount').on('show.bs.offcanvas', function () {
            renderDiscountDrawer();
        });
        loadDraftCart().always(function () {
            if (window.editOrder) {
                // Process Order: seed / refresh the estimate draft in the cart.
                applyEditOrder(window.editOrder);
                scheduleDraftCartSave(0);
            } else if (discardEstimateDraftsForFreshOrder()) {
                // New Order: do not restore a previous Process Order estimate.
                scheduleDraftCartSave(0);
            }

            refreshOrderDropdown();
            restoreActiveOrderMeta();
            fillServiceFeeForm();
            renderCart();
        });

        // Initialize centralized CustomerManager for "Add Customer" modal
        if (typeof window.CustomerManager === 'function') {
            new window.CustomerManager({
                onSaveSuccess: function (response) {
                    const $customerSelect = $('#customer_type_filter');
                    const customer = response.data || {};

                    if (customer.id && $customerSelect.length) {
                        const selection = customerSelectionFromData(customer);
                        const newOption = new Option(selection.text, selection.id, true, true);
                        $(newOption).data('selection', selection);
                        $customerSelect.append(newOption).trigger('change');
                        $customerSelect.trigger({
                            type: 'select2:select',
                            params: { data: selection }
                        });
                    }
                }
            });
        }

        // Initialize centralized VehicleManager for "Add Vehicle" modal
        if (typeof window.VehicleManager === 'function') {
            const vehicleManager = new window.VehicleManager({
                onSaveSuccess: function (response) {
                    const $customerSelect = $('#customer_type_filter');
                    const $vehicleSelect = $('#add_vehicle_filter');
                    const vehicle = response.data || {};

                    if (vehicle.customer_id && $customerSelect.length) {
                        const customerText = vehicle.customer_name || 'Walk-in Customer';
                        const currentCustomer = readSelectSelection($customerSelect);
                        const selection = currentCustomer && String(currentCustomer.id) === String(vehicle.customer_id) ? currentCustomer : {
                            id: vehicle.customer_id,
                            text: customerText
                        };
                        const customerOption = new Option(selection.text, selection.id, true, true);
                        $(customerOption).data('selection', selection);
                        $customerSelect.append(customerOption).trigger('change');
                        $customerSelect.trigger({
                            type: 'select2:select',
                            params: { data: selection }
                        });
                    }

                    if (vehicle.id && $vehicleSelect.length) {
                        const text = [vehicle.make, vehicle.model, vehicle.year].filter(Boolean).join(' ') || vehicle.plate_number;
                        const newOption = new Option(text, vehicle.id, true, true);
                        $vehicleSelect.append(newOption).trigger('change');
                        $vehicleSelect.trigger({
                            type: 'select2:select',
                            params: { data: { id: vehicle.id, text: text } }
                        });
                    }
                }
            });

            // Pre-select customer in vehicle modal if already selected in main dropdown
            $(document).on('click', '.add-vehicle-btn', function () {
                const customerId = $('#customer_type_filter').val();
                const customerName = $('#customer_type_filter').find('option:selected').text();

                if (customerId && vehicleManager.$form.length) {
                    const $modalCustomerSelect = vehicleManager.$form.find('#vehicle_customer_id');
                    if ($modalCustomerSelect.length) {
                        const newOption = new Option(customerName, customerId, true, true);
                        $modalCustomerSelect.append(newOption).trigger('change');
                    }
                }
            });
        }
    });

})(window.jQuery);

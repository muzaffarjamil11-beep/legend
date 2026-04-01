class QuickViewDrawer extends MenuDrawer {
  constructor() {
    super();

    this.setClasses({
      open: 'quick-view--open',
      opening: 'quick-view--opening',
      closing: 'quick-view--closing'
    });

    this.addEventListener('close', () => {
      const drawerContent = this.querySelector('.quick-view__content');
      drawerContent.innerHTML = '';
      drawerContent.classList.remove('hide-cover');

      document.dispatchEvent(new CustomEvent('quickview:close'));
    });
  }

  // Override the onBodyClick method to prevent closing when clicking on form elements
  onBodyClick(event) {
    const target = event.target;
    const quickViewContent = this.querySelector('.quick-view__content');
    
    // Don't close if clicking inside the quick view content
    if (quickViewContent && quickViewContent.contains(target)) {
      return;
    }
    
    // Don't close if clicking on interactive elements that should not close the drawer
    const interactiveSelectors = [
      'form', 'label', 'input', 'select', 'button', 'fieldset', 'textarea', 'option', 'legend',
      '.form__label', '.product-form__input', '.variant-selects', '.variant-radios',
      '.swatch-input__label', '.swatch-input__input', '.form__facet-checkbox', '.form__facet-radio',
      '.form__popup', '.select', '.select__select', '.dropdown-swatch', '.svg-wrapper',
      '.quantity', '.quantity__input', '.product-form__buttons', '.product-form__submit',
      '.shopify-payment-button', '.product-form__quantity', '.product-form__error-message-wrapper',
      '.product-form__recipient-error-message-wrapper', '.recipient-form', '.recipient-checkbox',
      '.modal-opener', '.link', '.link-with-icon', '.icon', '.field__input', '.text-area',
      '.button-input__input', '.swatch', '.size-selector', '#KiwiSizingChart',
      '[data-modal]', '[data-close]', '[data-drawer-close]', '.drawer-close-button',
      '.quick-view__close', '[role="dialog"]', '[aria-modal="true"]',
      '.product__info-container', '.product__media-wrapper', '.product__media',
      '.product__media-list', '.product__media-item', '.product__media-toggle',
      '.product__media-modal', '.product__media-slider'
    ];
    
    for (const selector of interactiveSelectors) {
      if (target.closest(selector)) {
        return; // Don't close the drawer
      }
    }
    
    // Only close if clicking outside the drawer entirely
    if (!this.contains(target)) {
      this.closeMenuDrawer(event);
    }
  }
}
customElements.define('quick-view-drawer', QuickViewDrawer);

class QuickViewButton extends MenuDrawer {
  constructor() {
    super();

    this.addEventListener('click', () => {
      const wrapper = this.closest('.card-wrapper');
      const drawer = wrapper.querySelector('quick-view-drawer');
      if (drawer) {
        drawer.querySelector('summary').click();

        document.dispatchEvent(new CustomEvent('quickview:open', {
          detail: {
            productUrl: this.dataset.productUrl
          }
        }));
      }
      else if (this.dataset.productUrl) {
        window.location.href = this.dataset.productUrl;
      }
    });
  }
}
customElements.define('quick-view-button', QuickViewButton);

class QuickView extends HTMLElement {
  constructor() {
    super();
    this.cartUpdateUnsubscriber = null;
  }

  connectedCallback() {
    new IntersectionObserver(this.handleIntersection.bind(this)).observe(this);
    
    // Listen for cart updates to close the quick view when a product is added
    this.cartUpdateUnsubscriber = subscribe(PUB_SUB_EVENTS.cartUpdate, this.handleCartUpdate.bind(this));
    
    // Also listen for custom cart events
    document.addEventListener('cart:updated', this.handleCartUpdated.bind(this));
    document.addEventListener('product:added-to-cart', this.handleProductAdded.bind(this));
    document.addEventListener('ajaxProduct:added', this.handleAjaxProductAdded.bind(this));
  }

  disconnectedCallback() {
    // Clean up event listeners
    if (this.cartUpdateUnsubscriber) {
      this.cartUpdateUnsubscriber();
    }
    document.removeEventListener('cart:updated', this.handleCartUpdated.bind(this));
    document.removeEventListener('product:added-to-cart', this.handleProductAdded.bind(this));
    document.removeEventListener('ajaxProduct:added', this.handleAjaxProductAdded.bind(this));
  }

  handleCartUpdate(event) {
    // Close quick view when a product is successfully added to cart
    if (event.source === 'product-form' && !event.errors) {
      this.closeQuickView();
    }
  }

  handleCartUpdated(event) {
    // Close quick view when cart is updated
    this.closeQuickView();
  }

  handleProductAdded(event) {
    // Close quick view when a product is added
    this.closeQuickView();
  }

  handleAjaxProductAdded(event) {
    // Close quick view when a product is added via AJAX
    this.closeQuickView();
  }

  closeQuickView() {
    // Add a small delay to ensure cart update is processed first
    setTimeout(() => {
      // Find the quick view drawer and close it
      const quickViewDrawer = this.closest('quick-view-drawer');
      if (quickViewDrawer) {
        const details = quickViewDrawer.querySelector('details');
        if (details && details.hasAttribute('open')) {
          details.removeAttribute('open');
        }
      }
    }, 100);
  }

  handleIntersection(entries, _observer) {
    if (!entries[0].isIntersecting) return;

    const selector = '.quick-view__content';
    const drawerContent = this.querySelector(selector);
    const productUrl = this.dataset.productUrl.split('?')[0];
    const sectionUrl = `${productUrl}?view=modal`;

    fetch(sectionUrl)
      .then(response => response.text())
      .then(responseText => {
        setTimeout(() => {
          const responseHTML = new DOMParser().parseFromString(responseText, 'text/html');
          const productElement = responseHTML.querySelector(selector);
          this.setInnerHTML(drawerContent, productElement.innerHTML);

          if (window.Shopify && Shopify.PaymentButton) {
            Shopify.PaymentButton.init();
          }
        }, 200);

        setTimeout(() => {
          drawerContent.classList.add('hide-cover');

          document.dispatchEvent(new CustomEvent('quickview:loaded', {
            detail: {
              productUrl: this.dataset.productUrl
            }
          }));
        }, 500);
      })
      .catch(e => {
        console.error(e);
      });
  }

  setInnerHTML(element, html) {
    element.innerHTML = html;

    // Reinjects the script tags to allow execution. By default, scripts are disabled when using element.innerHTML.
    element.querySelectorAll('script').forEach(oldScriptTag => {
      const newScriptTag = document.createElement('script');
      Array.from(oldScriptTag.attributes).forEach(attribute => {
        newScriptTag.setAttribute(attribute.name, attribute.value)
      });
      newScriptTag.appendChild(document.createTextNode(oldScriptTag.innerHTML));
      oldScriptTag.parentNode.replaceChild(newScriptTag, oldScriptTag);
    });

    // Reinitialize custom elements to ensure they work properly
    this.reinitializeCustomElements(element);
  }

  reinitializeCustomElements(container) {
    // List of custom elements that need to be reinitialized
    const customElementTags = [
      'variant-selects',
      'variant-radios', 
      'product-info',
      'quantity-input',
      'color-swatch-radios',
      'recipient-form',
      'price-per-item',
      'select-wrapper',
      'modal-opener',
      'modal-dialog',
      'deferred-media',
      'product-model',
      'product-gallery',
      'thumbnail-slider',
      'slideshow-component',
      'testimonials-component',
      'use-animate',
      'animate-sticky',
      'lookbook-component',
      'tab-collage',
      'countdown-timer',
      'g-map',
      'related-buttons',
      'product-recently-viewed',
      'recently-viewed-products',
      'video-section',
      'bundle-product',
      'bundle-products',
      'shop-the-look',
      'image-comparison',
      'scrolling-promotion',
      'accordion-tab',
      'product-recommendations',
      'header-menu-toggle',
      'option-table',
      'localization-form'
    ];

    // Force reinitialization by cloning and replacing elements
    customElementTags.forEach(tagName => {
      const elements = container.querySelectorAll(tagName);
      elements.forEach(element => {
        // Clone the element to force reinitialization
        const clone = element.cloneNode(true);
        element.parentNode.replaceChild(clone, element);
      });
    });

    // Handle product-form elements specially to maintain cart reference
    container.querySelectorAll('product-form').forEach(productForm => {
      // Clone the element
      const clone = productForm.cloneNode(true);
      
      // Replace the element
      productForm.parentNode.replaceChild(clone, productForm);
      
      // Ensure the cart reference is properly set after reinitialization
      setTimeout(() => {
        if (clone.cart === null || clone.cart === undefined) {
          clone.cart = document.querySelector('mini-cart');
        }
      }, 10);
    });

    // Additional initialization for specific elements that need special handling
    this.initializeSpecificElements(container);

    // Final verification: ensure all product-form elements have cart reference
    setTimeout(() => {
      container.querySelectorAll('product-form').forEach(productForm => {
        if (productForm.cart === null || productForm.cart === undefined) {
          productForm.cart = document.querySelector('mini-cart');
        }
      });
      
      // Dispatch event to notify that reinitialization is complete
      container.dispatchEvent(new CustomEvent('quickview:elements-reinitialized', {
        bubbles: true,
        detail: { container }
      }));
    }, 100);
  }

  initializeSpecificElements(container) {
    // Reinitialize variant selects with proper event handling
    container.querySelectorAll('variant-selects').forEach(variantSelect => {
      // Remove any existing event listeners and reattach them
      const selects = variantSelect.querySelectorAll('select');
      const inputs = variantSelect.querySelectorAll('input[type="radio"]');
      
      selects.forEach(select => {
        // Clone the select to remove old event listeners
        const newSelect = select.cloneNode(true);
        select.parentNode.replaceChild(newSelect, select);
      });
      
      inputs.forEach(input => {
        // Clone the input to remove old event listeners
        const newInput = input.cloneNode(true);
        input.parentNode.replaceChild(newInput, input);
      });
    });

    // Ensure all product-form elements have proper cart reference
    container.querySelectorAll('product-form').forEach(productForm => {
      if (productForm.cart === null || productForm.cart === undefined) {
        productForm.cart = document.querySelector('mini-cart');
      }
    });

    // Reinitialize quantity inputs
    container.querySelectorAll('quantity-input').forEach(quantityInput => {
      const input = quantityInput.querySelector('input');
      const buttons = quantityInput.querySelectorAll('button');
      
      if (input) {
        const newInput = input.cloneNode(true);
        input.parentNode.replaceChild(newInput, input);
      }
      
      buttons.forEach(button => {
        const newButton = button.cloneNode(true);
        button.parentNode.replaceChild(newButton, button);
      });
    });
  }
}
customElements.define('quick-view', QuickView);

/**
 * Pack Selector Component
 * Handles switching between different pack sizes (Single, 3-pack, 6-pack)
 * and updates the product form accordingly
 */

class PackSelector extends HTMLElement {
  constructor() {
    super();
    this.packProducts = null;
    this.currentPack = 'single';
    this.productInfo = null;
    this.sectionId = this.dataset.section;
    this.init();
  }

  init() {
    this.loadPackData();
    this.bindEvents();
    this.updateSelectedPackDisplay();
  }

  loadPackData() {
    const packDataElement = this.querySelector('[data-pack-products]');
    if (packDataElement) {
      try {
        this.packProducts = JSON.parse(packDataElement.textContent);
      } catch (error) {
        console.error('Error parsing pack products data:', error);
      }
    }
  }

  bindEvents() {
    this.addEventListener('change', this.handlePackChange.bind(this));
    
    // Listen for variant changes to update pack availability
    if (window.PUB_SUB_EVENTS) {
      document.addEventListener('optionValueSelectionChange', this.handleVariantChange.bind(this));
    }
  }

  handlePackChange(event) {
    if (event.target.name !== `pack-size-${this.dataset.section}`) return;
    
    const selectedPack = event.target.value;
    const isInvalid = event.target.dataset.invalid === 'true';
    
    console.log('Pack changed to:', selectedPack, 'Invalid:', isInvalid);
    
    this.currentPack = selectedPack;
    
    this.updateSelectedPackDisplay();
    
    // If the pack is invalid (same product), don't switch
    if (isInvalid) {
      console.log('Pack is invalid (same product), not switching');
      return;
    }
    
    this.switchToPackProduct(selectedPack);
  }

  handleVariantChange(event) {
    // Update pack availability based on current variant selection
    this.updatePackAvailability();
  }

  updateSelectedPackDisplay() {
    const selectedPackDisplay = this.querySelector('[data-selected-pack-value]');
    if (selectedPackDisplay) {
      const packLabels = {
        'single': 'Single',
        'three': '3-Pack', 
        'six': '6-Pack'
      };
      selectedPackDisplay.textContent = packLabels[this.currentPack] || 'Single';
    }
  }

  async switchToPackProduct(packType) {
    console.log('Switching to pack product:', packType);
    
    if (!this.packProducts || !this.packProducts[packType]) {
      console.error('Pack product data not available for:', packType);
      return;
    }

    const packProduct = this.packProducts[packType];
    const currentProductId = this.getCurrentProductId();
    
    console.log('Pack product:', packProduct);
    console.log('Current product ID:', currentProductId);
    
    // If it's the same product, just update the form
    if (packProduct.id === currentProductId) {
      console.log('Same product, updating form only');
      this.updateProductForm(packProduct);
      return;
    }

    // For different products, redirect to the new product URL
    if (packProduct.url && packProduct.url !== window.location.pathname) {
      console.log('Different product, redirecting to:', packProduct.url);
      window.location.href = packProduct.url;
      return;
    }

    // If we need to fetch new product data (same URL but different product)
    console.log('Fetching new product data for same URL');
    try {
      const response = await fetch(`${packProduct.url}?section_id=${this.dataset.section}`);
      const html = await response.text();
      const parser = new DOMParser();
      const doc = parser.parseFromString(html, 'text/html');
      
      // Update the product info section
      this.updateProductInfo(doc);
      
      // Update URL
      this.updateURL(packProduct.url);
      
    } catch (error) {
      console.error('Error switching to pack product:', error);
    }
  }

  updateProductInfo(doc) {
    const newProductInfo = doc.querySelector('product-info');
    const currentProductInfo = document.querySelector('product-info');
    
    if (newProductInfo && currentProductInfo) {
      // Update variant selectors - preserve existing structure
      const newVariantSelects = newProductInfo.querySelector('product-variant-selects');
      const currentVariantSelects = currentProductInfo.querySelector('product-variant-selects');
      
      if (newVariantSelects && currentVariantSelects) {
        // Store current selected values before updating
        const currentSelections = this.getCurrentVariantSelections();
        
        // Update the variant selectors content
        currentVariantSelects.innerHTML = newVariantSelects.innerHTML;
        
        // Restore selections if possible
        this.restoreVariantSelections(currentSelections);
      }
      
      // Update product form
      const newProductForm = newProductInfo.querySelector('product-form');
      const currentProductForm = currentProductInfo.querySelector('product-form');
      
      if (newProductForm && currentProductForm) {
        currentProductForm.innerHTML = newProductForm.innerHTML;
      }
      
      // Update price and other product details
      this.updateProductDetails(newProductInfo, currentProductInfo);
    }
  }

  updateProductDetails(sourceElement, targetElement) {
    const selectors = [
      '#price',
      '#ProductPurchaseInfo', 
      '#ProductStickyCart',
      '#Sku',
      '#Inventory'
    ];
    
    selectors.forEach(selector => {
      const source = sourceElement.querySelector(selector);
      const target = targetElement.querySelector(selector);
      
      if (source && target) {
        target.innerHTML = source.innerHTML;
        target.className = source.className;
      }
    });
  }

  updateProductForm(packProduct) {
    // Update the variant ID input
    const variantInput = document.querySelector('input[name="id"]');
    if (variantInput && packProduct.variants && packProduct.variants.length > 0) {
      variantInput.value = packProduct.variants[0].id;
    }
  }

  updateURL(newUrl) {
    if (this.dataset.updateUrl !== 'false') {
      window.history.replaceState({}, '', newUrl);
    }
  }

  updatePackAvailability() {
    // This would check variant availability and disable unavailable packs
    // Implementation depends on your specific variant logic
  }

  getCurrentProductId() {
    const productInfo = document.querySelector('product-info');
    return productInfo ? productInfo.dataset.productId : null;
  }

  getCurrentVariantSelections() {
    const selections = {};
    const variantSelects = document.querySelector('product-variant-selects');
    
    if (variantSelects) {
      // Get selected radio buttons
      const selectedRadios = variantSelects.querySelectorAll('input[type="radio"]:checked');
      selectedRadios.forEach(radio => {
        const optionName = radio.name;
        selections[optionName] = radio.value;
      });
      
      // Get selected dropdown options
      const selectedOptions = variantSelects.querySelectorAll('select option:checked');
      selectedOptions.forEach(option => {
        const selectName = option.closest('select').name;
        selections[selectName] = option.value;
      });
    }
    
    return selections;
  }

  restoreVariantSelections(selections) {
    const variantSelects = document.querySelector('product-variant-selects');
    
    if (variantSelects && selections) {
      // Restore radio button selections
      Object.entries(selections).forEach(([name, value]) => {
        const radio = variantSelects.querySelector(`input[name="${name}"][value="${value}"]`);
        if (radio) {
          radio.checked = true;
          radio.dispatchEvent(new Event('change', { bubbles: true }));
        }
        
        // Restore select options
        const select = variantSelects.querySelector(`select[name="${name}"]`);
        if (select) {
          select.value = value;
          select.dispatchEvent(new Event('change', { bubbles: true }));
        }
      });
    }
  }

  // Public method to get current pack selection
  getCurrentPack() {
    return this.currentPack;
  }

  // Public method to get current pack product data
  getCurrentPackProduct() {
    return this.packProducts ? this.packProducts[this.currentPack] : null;
  }
}

// Register the custom element
if (!customElements.get('pack-selector')) {
  customElements.define('pack-selector', PackSelector);
}

// Initialize pack selectors on page load
document.addEventListener('DOMContentLoaded', function() {
  const packSelectors = document.querySelectorAll('pack-selector');
  packSelectors.forEach(selector => {
    // Already initialized via custom element constructor
  });
});

// Export for use in other scripts
window.PackSelector = PackSelector;

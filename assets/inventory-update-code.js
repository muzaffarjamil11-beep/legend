// Add this code to your product-info.js file or theme.js

// Extend the existing ProductInfo class handleUpdateProductInfo method
// Find the section around line 172-199 and add the inventory update

// Add this helper function at the class level (around line 170, before handleUpdateProductInfo)
updateInventoryDisplay(variant) {
  const inventoryElement = this.querySelector(`#Inventory-${this.dataset.section} .inventory`);
  const inventoryContainer = this.querySelector(`#Inventory-${this.dataset.section}`);
  
  if (!inventoryElement || !inventoryContainer) return;
  
  if (!variant || !variant.available) {
    inventoryContainer.classList.add('hidden');
    return;
  }
  
  inventoryContainer.classList.remove('hidden');
  
  if (variant.inventory_management === 'shopify') {
    if (variant.inventory_quantity > 0) {
      inventoryElement.textContent = `${variant.inventory_quantity} ${theme.strings.inventoryInStock || 'in stock'}`;
    } else {
      inventoryElement.textContent = theme.strings.inventoryOutOfStock || 'Out of stock';
    }
  } else {
    inventoryElement.textContent = theme.strings.inventoryAvailable || 'Available';
  }
}

// Then modify the handleUpdateProductInfo method to call this function
// Add this line after line 186 (after this.updateMedia call):
// this.updateInventoryDisplay(variant);

// Complete modified handleUpdateProductInfo method:
handleUpdateProductInfo(productUrl) {
  return (html) => {
    const variant = this.getSelectedVariant(html);

    this.pickupAvailability?.update(variant);
    this.updateOptionValues(html);
    this.updateURL(productUrl, variant?.id);
    this.updateVariantInputs(variant?.id);

    if (!variant) {
      this.setUnavailable();
      return;
    }

    this.updateMedia(html, variant?.featured_media?.id);
    
    // ADD THIS LINE - Update inventory display
    this.updateInventoryDisplay(variant);

    const updateSourceFromDestination = (id, shouldHide = (source) => false) => {
      const source = html.getElementById(`${id}-${this.sectionId}`);
      const destination = this.querySelector(`#${id}-${this.dataset.section}`);
      if (source && destination) {
        destination.innerHTML = source.innerHTML;
        destination.classList.toggle('hidden', shouldHide(source));
      }
    };

    updateSourceFromDestination('price');
    updateSourceFromDestination('Price-Alt');
    updateSourceFromDestination('Sku', ({ classList }) => classList.contains('hidden'));
    updateSourceFromDestination('Price-Per-Item', ({ classList }) => classList.contains('hidden'));
    updateSourceFromDestination('Volume-Note', ({ classList }) => classList.contains('hidden'));
    updateSourceFromDestination('Volume', ({ classList }) => classList.contains('hidden'));
    updateSourceFromDestination('Quantity-Rules', ({ classList }) => classList.contains('hidden'));

    // Update inventory from source (alternative method using the existing pattern)
    // Uncomment this if you prefer to use the HTML from the server response instead
    // updateSourceFromDestination('Inventory', ({ classList }) => classList.contains('hidden'));

    this.updateQuantityRules(this.sectionId, html);
    this.querySelector(`#Quantity-Form-${this.dataset.section}`)?.classList.remove('hidden');
    this.querySelector(`#Quantity-Form-${this.dataset.section}-sticky`)?.classList.remove('hidden');
    this.productForm?.toggleSubmitButton(
      !variant.available,
      variant.available ? theme.variantStrings.addToCart : theme.variantStrings.soldOut
    );

    publish(PUB_SUB_EVENTS.variantChange, {
      data: {
        sectionId: this.dataset.section,
        html,
        variant,
      },
    });
  };
}
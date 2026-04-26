import EnhancedScrollbar from '../modules/enhanced-scrollbar.js';
import helpData from '../docs/help.json';

class Kaysa {
  static DEFAULTS = {
    scrollSpeed: 0.8, // Scroll speed (default: 0.8)
    gap: '15px', // Gap between items (default: '15px')
    enhancedScrollbar: false, // Use custom scrollbar (default: false)
    prevButtonContent: '<', // Default content for the left button
    nextButtonContent: '>', // Default content for the right button
    onError: null, // (error, context) => {} — consumer error callback
  };

  // --- Private Class Fields ---
  #config = new Map();
  #container;
  #itemsContainer;
  #prevBtn;
  #nextBtn;
  #enhancedScrollbar;
  #disabled = false;
  #scrollLeftHandler;
  #scrollRightHandler;
  #scrollUpdateHandler;
  #resizeObserver;

  /**
   * Initialize Kaysa slider
   * @param {HTMLElement|Object} input - HTML element or configuration object
   */
  constructor (targetOrConfig = {}) {
    // If targetOrConfig is an HTMLElement, accept it as the target
    if (targetOrConfig instanceof globalThis.HTMLElement) {

      this.#container = targetOrConfig;
      this.#config.set('target', targetOrConfig);
    } else if (typeof targetOrConfig === 'object') {
      if (!targetOrConfig.target) throw new Error('Kaysa: "target" parameter is required');

      this.#container = typeof targetOrConfig.target === 'string'? document.querySelector(targetOrConfig.target) || document.getElementById(targetOrConfig.target.replace('#', '')): targetOrConfig.target;

      if (!this.#container) throw new Error(`Kaysa: Element "${targetOrConfig.target}" not found`);

      // Merge configuration
      this.#mergeConfig(targetOrConfig);
    } else {
      throw new TypeError('Kaysa: Input must be an HTMLElement or a configuration object');
    }

    if (this.#container.__kaysa) return this.#container.__kaysa;

    // Prepare and initialize slider structure
    this.#prepareStructure();
    this.#init();

    this.#container.__kaysa = this;

    // Make content visible
    this.#showContent();
  }

  #showContent () {
    this.#container.classList.add('is-visible');
  }

  /**
   * Merge configuration with defaults
   * @param {Object} customConfig - User-provided configuration
   */
  #mergeConfig (customConfig) {
  // data-attributes → config keys
    const configFromAttributes = {};

    Object.entries(this.#container.dataset).forEach(([key, value]) => {
      if (!key.startsWith('kaysa')) return;
      const rawKey = key.replace('kaysa', '');
      if (!rawKey) return;
      const keyToConfig = rawKey.charAt(0).toLowerCase() + rawKey.slice(1);
      configFromAttributes[keyToConfig] = Kaysa.#coerceDataValue(value);
    });

    [Kaysa.DEFAULTS, customConfig, configFromAttributes].forEach(source => {
      Object.entries(source).forEach(([key, value]) => {
        this.#config.set(key, value);
      });
    });

  }

  /**
   * Coerce a `data-*` attribute string value into its native type.
   * Mirrors Tepsi parity: 'true'/'false' → boolean, 'null' → null,
   * numeric → Number, JSON array/object → parsed, else string.
   *
   * @param {string} val - Raw attribute string
   * @returns {*} Coerced value
   */
  static #coerceDataValue (val) {
    if (val === 'true')  return true;
    if (val === 'false') return false;
    if (val === 'null')  return null;

    const trimmed = val.trim();
    if (trimmed.startsWith('[') || trimmed.startsWith('{')) {
      try { return JSON.parse(trimmed); } catch { /* fall through to string */ }
    }

    if (val !== '' && !isNaN(val) && !isNaN(parseFloat(val))) {
      return Number(val);
    }

    return val;
  }

  #handleError (error, context = {}) {
    const onError = this.#config.get('onError');

    if (typeof onError === 'function') {
      try {
        onError(error, context);
      } catch (callbackError) {
        console.error('[Kaysa] onError callback threw an error.', callbackError);
      }
    } else {
      console.error('[Kaysa]', error.message || error, context);
    }
  }

  /**
     * Prepare DOM structure
     */
  #prepareStructure () {
    this.#itemsContainer = this.#container.querySelector('.kaysa__items');

    if (!this.#itemsContainer) {
      this.#itemsContainer = document.createElement('div');
      this.#itemsContainer.className = 'kaysa__items';
      this.#itemsContainer.style.gap = this.#config.get('gap');

      while (this.#container.firstChild) {
        this.#itemsContainer.appendChild(this.#container.firstChild);
      }

      this.#container.appendChild(this.#itemsContainer);
    }

    this.#container.classList.add('kaysa__container');
  }

  /**
     * Initialize slider components
     */
  #init () {
    if (this.#config.get('enhancedScrollbar')) {
      this.#initScrollbar();
    }
    this.#initButtons();
    this.#addEventListeners();
  }

  /**
     * Initialize custom scrollbar
     */
  #initScrollbar () {
    try {
      this.#enhancedScrollbar = new EnhancedScrollbar(this.#container, this.#config.get('scrollbarOptions'));
    } catch (err) {
      this.#handleError(err, { module: 'kaysa', operation: 'initScrollbar' });
    }
  }

  /**
     * Create navigation buttons
     */
  #initButtons () {
    this.#prevBtn = this.#createButton('left');
    this.#nextBtn = this.#createButton('right');

    this.#updateButtons();
  }

  /**
     * Create a navigation button
     * @param {string} direction - 'left' or 'right'
     * @returns {HTMLElement} Button element
     */
  #createButton (direction) {
    const btn = document.createElement('button');
    btn.className = `kaysa__button kaysa__button--${direction}`;

    // Get button content from configuration
    const content = this.#config.get(`${direction === 'left' ? 'prevButtonContent' : 'nextButtonContent'}`);
    btn.innerHTML = content || (direction === 'left' ? '<' : '>');

    this.#container.appendChild(btn);

    return btn;
  }

  /**
     * Add event listeners
     */
  #addEventListeners () {
    this.#scrollLeftHandler = () => this.scroll('left');
    this.#scrollRightHandler = () => this.scroll('right');
    this.#scrollUpdateHandler = () => this.#updateButtons();

    this.#prevBtn.addEventListener('click', this.#scrollLeftHandler);
    this.#nextBtn.addEventListener('click', this.#scrollRightHandler);

    this.#itemsContainer.addEventListener('scroll', this.#scrollUpdateHandler);

    this.#resizeObserver = new ResizeObserver(() => this.#updateButtons());
    this.#resizeObserver.observe(this.#itemsContainer);
  }

  /**
     * Scroll the slider
     * @param {string} direction - 'left' or 'right'
     */
  scroll (direction) {
    if (this.#disabled) return;

    const amount = this.#itemsContainer.clientWidth * this.#config.get('scrollSpeed');
    this.#itemsContainer.scrollBy({
      left: direction === 'right' ? amount : -amount,
      behavior: 'smooth'
    });
  }

  /**
     * Update button states based on scroll position
     */
  #updateButtons () {
    const { scrollLeft, scrollWidth, clientWidth } = this.#itemsContainer;
    const hasScroll = scrollWidth > clientWidth;

    this.#prevBtn.style.display = hasScroll ? '' : 'none';
    this.#nextBtn.style.display = hasScroll ? '' : 'none';

    if (hasScroll) {
      const maxScroll = scrollWidth - clientWidth;
      this.#prevBtn.disabled = scrollLeft <= 0;
      this.#nextBtn.disabled = scrollLeft >= maxScroll;
    }

    if (this.#enhancedScrollbar) {
      this.#enhancedScrollbar.updateScrollbar();
    }
  }

  /**
     * Add an element to the slider
     * @param {HTMLElement} element - Element to add
     * @param {number} [index] - Position to insert at (default: end)
     */
  add (element, index) {
    if (this.#disabled) return;

    try {
      const { children } = this.#itemsContainer;

      if (index !== undefined && children[index]) {
        this.#itemsContainer.insertBefore(element, children[index]);
      } else {
        this.#itemsContainer.appendChild(element);
      }

      this.#updateButtons();
    } catch (error) {
      this.#handleError(error, { module: 'kaysa', operation: 'add', element });
    }
  }

  /**
     * Remove an element from the slider
     * @param {number} [index] - Index of the element to remove (default: last)
     */
  remove (index) {
    if (this.#disabled) return;

    try {
      const { children } = this.#itemsContainer;
      if (!children.length) return;

      const item = index !== undefined ? children[index] : children[children.length - 1];
      if (item) {
        item.remove();
        this.#updateButtons();
      }
    } catch (error) {
      this.#handleError(error, { module: 'kaysa', operation: 'remove', index });
    }
  }

  destroy () {
    this.#prevBtn.removeEventListener('click', this.#scrollLeftHandler);
    this.#nextBtn.removeEventListener('click', this.#scrollRightHandler);
    this.#itemsContainer.removeEventListener('scroll', this.#scrollUpdateHandler);

    this.#resizeObserver.disconnect();

    if (this.#enhancedScrollbar) {
      this.#enhancedScrollbar.destroy();
    }

    this.#prevBtn.remove();
    this.#nextBtn.remove();

    this.#container.classList.remove('kaysa__container', 'is-visible');
    delete this.#container.__kaysa;
    this.#config.clear();
  }

  enable () {
    this.#disabled = false;
    this.#container.classList.remove('is-disabled');
    this.#updateButtons();
  }

  disable () {
    this.#disabled = true;
    this.#container.classList.add('is-disabled');
  }

  /**
   * Returns the Kaysa instance attached to the given element.
   * @param {Element} element - Container element or a child of it.
   * @returns {Kaysa|undefined} Kaysa instance or undefined.
   */
  static getInstance (element) {
    return element?.__kaysa ?? element?.closest('.kaysa__container')?.__kaysa;
  }

  /**
   * Auto-init all `[data-kaysa]` elements on the page.
   * Constructor already parses `data-kaysa-*` attributes — this is a batch wrapper.
   *
   * @param {string} [selector='[data-kaysa]']
   * @returns {Kaysa[]} Created instances
   */
  static autoInit (selector = '[data-kaysa]') {
    return [...document.querySelectorAll(selector)].map(el => new Kaysa({ target: el }));
  }

  /**
   * Static method to display documentation in the console.
   */
  static help () {
    const lines = helpData.map(({ text, style }) => [`%c${text}\n`, style]);
    const messages = lines.map(([text]) => text);
    const styles = lines.flatMap(([_, style]) => style || '');

    console.info(messages.join(''), ...styles);
  }
}

export default Kaysa;

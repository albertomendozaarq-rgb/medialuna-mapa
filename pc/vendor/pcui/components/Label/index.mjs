import { CLASS_DEFAULT_MOUSEDOWN, CLASS_MULTIPLE_VALUES } from '../../class.mjs';
import { Element } from '../Element/index.mjs';

const CLASS_LABEL = 'pcui-label';
/**
 * The Label is a simple span element that displays some text.
 */
class Label extends Element {
    /**
     * Creates a new Label.
     *
     * @param args - The arguments.
     */
    constructor(args = {}) {
        super({ dom: 'span', ...args });
        this.class.add(CLASS_LABEL);
        this._unsafe = args.unsafe ?? false;
        this.text = args.text ?? args.value ?? '';
        if (args.allowTextSelection) {
            this.class.add(CLASS_DEFAULT_MOUSEDOWN);
        }
        if (args.nativeTooltip) {
            this.dom.title = this.text;
        }
        this.placeholder = args.placeholder;
        this.renderChanges = args.renderChanges ?? false;
        this.on('change', () => {
            if (this.renderChanges) {
                this.flash();
            }
        });
    }
    _updateText(value) {
        this.class.remove(CLASS_MULTIPLE_VALUES);
        if (this._text === value)
            return false;
        this._text = value;
        if (this._unsafe) {
            this._dom.innerHTML = value;
        }
        else {
            this._dom.textContent = value;
        }
        this.emit('change', value);
        return true;
    }
    /**
     * Sets the text of the Label.
     */
    set text(value) {
        if (value === undefined || value === null) {
            value = '';
        }
        const changed = this._updateText(value);
        if (changed && this._binding) {
            this._binding.setValue(value);
        }
    }
    /**
     * Gets the text of the Label.
     */
    get text() {
        return this._text;
    }
    /**
     * Sets the value of the Label. This is an alias for {@link Label#text}.
     */
    set value(value) {
        this.text = value;
    }
    /**
     * Gets the value of the Label. This is an alias for {@link Label#text}.
     */
    get value() {
        return this.text;
    }
    /**
     * Sets multiple values on the Label. If all values are the same, the Label will display that
     * value. Otherwise, it will be empty and display a "multiple values" state.
     */
    set values(values) {
        const different = values.some((v) => v !== values[0]);
        if (different) {
            this._updateText('');
            this.class.add(CLASS_MULTIPLE_VALUES);
        }
        else {
            this._updateText(values[0]);
        }
    }
    /**
     * Sets the placeholder text of the Label.
     */
    set placeholder(value) {
        if (value) {
            this.dom.setAttribute('placeholder', value);
        }
        else {
            this.dom.removeAttribute('placeholder');
        }
    }
    /**
     * Gets the placeholder text of the Label.
     */
    get placeholder() {
        return this.dom.getAttribute('placeholder');
    }
    /**
     * Sets whether the Label should flash when its value changes.
     */
    set renderChanges(value) {
        this._renderChanges = value;
    }
    /**
     * Gets whether the Label should flash when its value changes.
     */
    get renderChanges() {
        return this._renderChanges;
    }
}
Element.register('label', Label);

export { Label };
//# sourceMappingURL=index.mjs.map

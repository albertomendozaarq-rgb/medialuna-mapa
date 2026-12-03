import { Container } from '../Container/index.mjs';
import { GridViewItem } from '../GridViewItem/index.mjs';

const CLASS_ROOT = 'pcui-gridview';
const CLASS_VERTICAL = `${CLASS_ROOT}-vertical`;
/**
 * Represents a container that shows a flexible wrappable list of items that looks like a grid.
 * Contains {@link GridViewItem}s.
 */
class GridView extends Container {
    /**
     * Creates a new GridView.
     *
     * @param args - The arguments.
     */
    constructor(args = {}) {
        super(args);
        this._filterAnimationFrame = null;
        this._filterCanceled = false;
        this._selected = [];
        this._activeItem = null;
        this._onFocusIn = (evt) => {
            let node = evt.target;
            while (node && node !== this.dom) {
                if (node.ui instanceof GridViewItem) {
                    this._setActiveItem(node.ui);
                    return;
                }
                node = node.parentElement;
            }
        };
        this._onKeyDown = (evt) => {
            if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Enter'].indexOf(evt.key) === -1)
                return;
            const element = evt.target;
            if (element.tagName === 'INPUT')
                return;
            // Walk up from the event target to find the GridViewItem
            let targetElement = element;
            let item = null;
            while (targetElement && targetElement !== this.dom) {
                if (targetElement.ui instanceof GridViewItem) {
                    item = targetElement.ui;
                    break;
                }
                targetElement = targetElement.parentElement;
            }
            if (!item)
                return;
            evt.preventDefault();
            evt.stopPropagation();
            if (evt.key === 'Enter') {
                this.emit(GridView.EVENT_ACTIVATE, item);
                return;
            }
            if (!item.allowSelect)
                return;
            let target = null;
            if (this._vertical) {
                switch (evt.key) {
                    case 'ArrowUp':
                        target = item.previousSibling;
                        break;
                    case 'ArrowDown':
                        target = item.nextSibling;
                        break;
                    case 'ArrowLeft':
                        target = this._findItemInAdjacentRow(item, -1);
                        break;
                    case 'ArrowRight':
                        target = this._findItemInAdjacentRow(item, 1);
                        break;
                }
            }
            else {
                switch (evt.key) {
                    case 'ArrowLeft':
                        target = item.previousSibling;
                        break;
                    case 'ArrowRight':
                        target = item.nextSibling;
                        break;
                    case 'ArrowUp':
                        target = this._findItemInAdjacentRow(item, -1);
                        break;
                    case 'ArrowDown':
                        target = this._findItemInAdjacentRow(item, 1);
                        break;
                }
            }
            if (target) {
                this._selectSingleItem(target);
                target.focus();
            }
        };
        this._onDblClick = (evt) => {
            let targetElement = evt.target;
            let item = null;
            while (targetElement && targetElement !== this.dom) {
                if (targetElement.ui instanceof GridViewItem) {
                    item = targetElement.ui;
                    break;
                }
                targetElement = targetElement.parentElement;
            }
            if (item) {
                evt.preventDefault();
                evt.stopPropagation();
                this.emit(GridView.EVENT_ACTIVATE, item);
            }
        };
        this._vertical = !!args.vertical;
        this.class.add(this._vertical ? CLASS_VERTICAL : CLASS_ROOT);
        this.on('append', (element) => {
            this._onAppendGridViewItem(element);
        });
        this.on('remove', (element) => {
            this._onRemoveGridViewItem(element);
        });
        this._filterFn = args.filterFn;
        // Default options for GridView layout
        this._multiSelect = args.multiSelect ?? true;
        this._allowDeselect = args.allowDeselect ?? true;
        this.dom.addEventListener('keydown', this._onKeyDown);
        this.dom.addEventListener('dblclick', this._onDblClick);
        this.dom.addEventListener('focusin', this._onFocusIn);
    }
    _setActiveItem(item) {
        if (this._activeItem === item)
            return;
        if (this._activeItem && !this._activeItem.destroyed) {
            this._activeItem.dom.tabIndex = -1;
        }
        this._activeItem = item;
        if (item) {
            item.dom.tabIndex = 0;
        }
    }
    _onAppendGridViewItem(item) {
        if (!(item instanceof GridViewItem))
            return;
        if (!this._activeItem) {
            this._setActiveItem(item);
        }
        else {
            item.dom.tabIndex = -1;
        }
        let evtClick;
        if (this._clickFn) {
            evtClick = item.on('click', (evt) => this._clickFn(evt, item));
        }
        else {
            evtClick = item.on('click', (evt) => this._onClickItem(evt, item));
        }
        let evtSelect = item.on('select', () => this._onSelectItem(item));
        let evtDeselect;
        if (this._allowDeselect) {
            evtDeselect = item.on('deselect', () => this._onDeselectItem(item));
        }
        if (this._filterFn && !this._filterFn(item)) {
            item.hidden = true;
        }
        item.once('griditem:remove', () => {
            evtClick.unbind();
            evtClick = null;
            evtSelect.unbind();
            evtSelect = null;
            if (this._allowDeselect) {
                evtDeselect.unbind();
                evtDeselect = null;
            }
        });
    }
    _onRemoveGridViewItem(item) {
        if (!(item instanceof GridViewItem))
            return;
        item.selected = false;
        if (this._activeItem === item) {
            this._setActiveItem(null);
            this._validateActiveItem();
        }
        item.emit('griditem:remove');
        item.unbind('griditem:remove');
    }
    _onClickItem(evt, item) {
        if ((evt.ctrlKey || evt.metaKey) && this._multiSelect) {
            item.selected = !item.selected;
        }
        else if (evt.shiftKey && this._multiSelect) {
            const lastSelected = this._selected[this._selected.length - 1];
            if (lastSelected) {
                const comparePosition = lastSelected.dom.compareDocumentPosition(item.dom);
                if (comparePosition & Node.DOCUMENT_POSITION_FOLLOWING) {
                    let sibling = lastSelected.nextSibling;
                    while (sibling) {
                        sibling.selected = true;
                        if (sibling === item)
                            break;
                        sibling = sibling.nextSibling;
                    }
                }
                else {
                    let sibling = lastSelected.previousSibling;
                    while (sibling) {
                        sibling.selected = true;
                        if (sibling === item)
                            break;
                        sibling = sibling.previousSibling;
                    }
                }
            }
            else {
                item.selected = true;
            }
        }
        else {
            let othersSelected = false;
            let i = this._selected.length;
            while (i--) {
                if (this._selected[i] && this._selected[i] !== item) {
                    this._selected[i].selected = false;
                    othersSelected = true;
                }
            }
            if (othersSelected) {
                item.selected = true;
            }
            else {
                item.selected = !item.selected;
            }
        }
    }
    _onSelectItem(item) {
        this._selected.push(item);
        this._setActiveItem(item);
        this.emit('select', item);
    }
    _onDeselectItem(item) {
        const index = this._selected.indexOf(item);
        if (index !== -1) {
            this._selected.splice(index, 1);
            this.emit('deselect', item);
        }
    }
    _selectSingleItem(item) {
        let i = this._selected.length;
        while (i--) {
            if (this._selected[i] && this._selected[i] !== item) {
                this._selected[i].selected = false;
            }
        }
        item.selected = true;
    }
    _findItemInAdjacentRow(item, direction) {
        const positionProp = this._vertical ? 'offsetLeft' : 'offsetTop';
        const itemPos = item.dom[positionProp];
        // Determine the index of the current item within its row
        let index = 0;
        let sibling = item.previousSibling;
        while (sibling && sibling.dom[positionProp] === itemPos) {
            index++;
            sibling = sibling.previousSibling;
        }
        // Find the first item in the adjacent row
        let firstInRow = null;
        if (direction > 0) {
            let current = item.nextSibling;
            while (current) {
                if (current.dom[positionProp] !== itemPos) {
                    firstInRow = current;
                    break;
                }
                current = current.nextSibling;
            }
        }
        else {
            let lastInPrevRow = null;
            let current = item.previousSibling;
            while (current) {
                if (current.dom[positionProp] !== itemPos) {
                    lastInPrevRow = current;
                    break;
                }
                current = current.previousSibling;
            }
            if (!lastInPrevRow)
                return null;
            const prevPos = lastInPrevRow.dom[positionProp];
            firstInRow = lastInPrevRow;
            while (firstInRow.previousSibling &&
                firstInRow.previousSibling.dom[positionProp] === prevPos) {
                firstInRow = firstInRow.previousSibling;
            }
        }
        if (!firstInRow)
            return null;
        // Navigate to the same column position, or the last item if the row is shorter
        let target = firstInRow;
        const targetPos = target.dom[positionProp];
        for (let i = 0; i < index; i++) {
            const next = target.nextSibling;
            if (!next || next.dom[positionProp] !== targetPos)
                break;
            target = next;
        }
        return target;
    }
    _validateActiveItem() {
        if (this._activeItem && !this._activeItem.hidden && !this._activeItem.destroyed) {
            return;
        }
        this._setActiveItem(null);
        const children = this.dom.children;
        for (let i = 0; i < children.length; i++) {
            const child = children[i].ui;
            if (child instanceof GridViewItem && !child.hidden) {
                this._setActiveItem(child);
                return;
            }
        }
    }
    /**
     * Deselects all selected grid view items.
     */
    deselect() {
        let i = this._selected.length;
        while (i--) {
            if (this._selected[i]) {
                this._selected[i].selected = false;
            }
        }
    }
    /**
     * Filters grid view items with the filter function provided in the constructor.
     */
    filter() {
        this.forEachChild((child) => {
            if (child instanceof GridViewItem) {
                child.hidden = this._filterFn && !this._filterFn(child);
            }
        });
        this._validateActiveItem();
    }
    /**
     * Filters grid view items asynchronously by only allowing up to the specified number of grid
     * view item operations. Fires the following events:
     *
     * - filter:start - When filtering starts.
     * - filter:end - When filtering ends.
     * - filter:delay - When an animation frame is requested to process another batch.
     * - filter:cancel - When filtering is canceled.
     *
     * @param batchLimit - The maximum number of items to show before requesting another animation frame.
     */
    filterAsync(batchLimit = 100) {
        let i = 0;
        const children = this.dom.childNodes;
        const len = children.length;
        this.emit('filter:start');
        this._filterCanceled = false;
        const next = () => {
            this._filterAnimationFrame = null;
            let visible = 0;
            let activeItemHidden = false;
            for (; i < len && visible < batchLimit; i++) {
                if (this._filterCanceled) {
                    this._filterCanceled = false;
                    this.emit('filter:cancel');
                    return;
                }
                const child = children[i].ui;
                if (child instanceof GridViewItem) {
                    if (this._filterFn && !this._filterFn(child)) {
                        child.hidden = true;
                        if (child === this._activeItem) {
                            activeItemHidden = true;
                        }
                    }
                    else {
                        child.hidden = false;
                        visible++;
                    }
                }
            }
            if (activeItemHidden) {
                this._validateActiveItem();
            }
            if (i < len) {
                this.emit('filter:delay');
                this._filterAnimationFrame = requestAnimationFrame(next);
            }
            else {
                this.emit('filter:end');
            }
        };
        next();
    }
    /**
     * Cancels asynchronous filtering.
     */
    filterAsyncCancel() {
        if (this._filterAnimationFrame) {
            cancelAnimationFrame(this._filterAnimationFrame);
            this._filterAnimationFrame = null;
        }
        else {
            this._filterCanceled = true;
        }
    }
    destroy() {
        if (this._destroyed)
            return;
        this.dom.removeEventListener('keydown', this._onKeyDown);
        this.dom.removeEventListener('dblclick', this._onDblClick);
        this.dom.removeEventListener('focusin', this._onFocusIn);
        if (this._filterAnimationFrame) {
            cancelAnimationFrame(this._filterAnimationFrame);
            this._filterAnimationFrame = null;
        }
        super.destroy();
    }
    /**
     * Gets the selected GridViewItems.
     */
    get selected() {
        return this._selected.slice();
    }
    /**
     * Gets whether the grid layout is vertical or not.
     */
    get vertical() {
        return this._vertical;
    }
}
/**
 * Fired when user activates a {@link GridViewItem} by pressing Enter or double-clicking.
 *
 * @event
 * @example
 * ```ts
 * const gridView = new GridView();
 * gridView.on('activate', (item: GridViewItem) => {
 *     console.log(`Activated item ${item.text}`);
 * });
 * ```
 */
GridView.EVENT_ACTIVATE = 'activate';

export { GridView };
//# sourceMappingURL=index.mjs.map

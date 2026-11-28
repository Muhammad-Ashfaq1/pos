const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const vm = require('node:vm');
const { spawnSync } = require('node:child_process');

const source = readFileSync('public/assets/js/employee/new-order.js', 'utf8');
const sandbox = vm.createContext({
    URL, window: {location: {href: 'https://shop.example.test/pos'}},
    document: {querySelector: () => null}, formatMoney: String, inCartQuantity: () => 0,
    discountLabel: () => '', isTruthyFlag: Boolean, isItemOutOfStock: () => false,
    renderAddToCartButtonHtml: () => '',
});
for (const name of ['escape', 'encodePayload', 'productImageUrl', 'buildProductDetailCard', 'buildPosProductCard']) {
    const start = source.indexOf('    function ' + name + '(');
    assert.ok(start >= 0);
    const end = source.indexOf('\n    }\n', start);
    vm.runInContext(source.slice(start, end + 6), sandbox);
}
for (const name of ['buildProductDetailCard', 'buildPosProductCard']) {
    test(name + ' preserves literal labels and the public image URL', () => {
        const label = `Oil "A&B" <sample> '1'`;
        const html = sandbox[name]({name: label, sku: label, barcode: label, id: 7, image_url: '/storage/products/oil.jpg'});
        // Use PHP DOM (a Laravel dependency) to validate the rendered attributes and text.
        const parsed = spawnSync('php', ['-r', [
            '$doc = new DOMDocument(); @$doc->loadHTML(stream_get_contents(STDIN));',
            '$xp = new DOMXPath($doc); $card = $xp->query("//*[@data-type]")->item(0);',
            '$img = $xp->query("//img")->item(0); $title = $xp->query("//h5|//h6")->item(0);',
            'echo json_encode([$card->getAttribute("data-name"), $card->getAttribute("data-sku"), $card->getAttribute("data-barcode"), $img->getAttribute("alt"), $title->textContent, $img->getAttribute("src"), $xp->query("//sample")->length]);',
        ].join(' ')], {input: html, encoding: 'utf8'});
        assert.equal(parsed.status, 0, parsed.stderr);
        assert.deepEqual(JSON.parse(parsed.stdout), [label, label, label, label, label, 'https://shop.example.test/storage/products/oil.jpg', 0]);
    });
}

<?php
namespace OCA\AdminOnlyTagCreation\AppInfo;

use OCP\AppFramework\App;
use OCP\Util;

class Application extends App {
    public function __construct(array $urlParams = []) {
        parent::__construct('adminonlytagcreation', $urlParams);
        $this->register();
    }

    /**
     * Register scripts and styles for the app.
     *
     * Script order matters: adminCheck then elementObserver then main.
     */
    public function register(): void {
        // load js helpers first, then main wiring
        Util::addScript('adminonlytagcreation', 'adminCheck');            // js/adminCheck.js
        Util::addScript('adminonlytagcreation', 'elementAddedObserver');  // js/elementAddedObserver.js
        Util::addScript('adminonlytagcreation', 'main');                  // js/main.js
    }
}
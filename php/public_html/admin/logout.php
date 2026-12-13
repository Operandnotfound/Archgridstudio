<?php
declare(strict_types=1);

require __DIR__ . '/../../private/lib/bootstrap.php';
require ARCHGRID_PRIVATE . '/lib/auth.php';

archgrid_security_headers(true);
admin_session_start();
admin_logout();

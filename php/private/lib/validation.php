<?php
declare(strict_types=1);

/**
 * Server-side validation for the enquiry payload. Client-side checks are a
 * convenience; these are the checks that actually decide what is stored.
 */

const ALLOWED_CONTACT_METHODS = ['email', 'phone', 'whatsapp'];
const ALLOWED_PROJECT_TYPES = ['residential', 'commercial', 'renovation', 'specialist'];
const ALLOWED_SERVICE_SLUGS = [
    'interior-design-and-execution',
    'false-ceiling-and-electrical',
    'tiles-and-flooring',
    'epoxy-flooring',
    'aluminium-and-glass',
    'wooden-and-modular',
    'wall-design-and-finishes',
    'commercial-projects',
    'residential-projects',
    'hvac-solutions',
];
const ALLOWED_BUDGET_RANGES = ['', 'under-5l', '5-15l', '15-30l', '30l-plus'];
const ALLOWED_START_WINDOWS = ['', 'immediate', '1-3-months', '3-6-months', '6-months-plus'];
const ALLOWED_CALLBACK_TIMES = ['', 'morning', 'afternoon', 'evening'];

/**
 * @param array<string, mixed> $input
 * @return array{errors: array<string, string>, data: array<string, mixed>}
 */
function validate_enquiry(array $input): array
{
    $errors = [];

    $name = trim((string) ($input['name'] ?? ''));
    if (mb_strlen($name) < 2) {
        $errors['name'] = 'Please enter your name.';
    } elseif (mb_strlen($name) > 120) {
        $errors['name'] = 'Please use 120 characters or fewer.';
    }

    $email = trim((string) ($input['email'] ?? ''));
    if ($email === '' || filter_var($email, FILTER_VALIDATE_EMAIL) === false) {
        $errors['email'] = 'Please enter a valid email address.';
    } elseif (mb_strlen($email) > 255) {
        $errors['email'] = 'Please use a shorter email address.';
    }

    $contactMethod = strtolower(trim((string) ($input['contact_method'] ?? '')));
    if (!in_array($contactMethod, ALLOWED_CONTACT_METHODS, true)) {
        $errors['contact_method'] = 'Choose how you would like to be contacted.';
    }

    $phone = trim((string) ($input['phone'] ?? ''));
    $phoneDigits = preg_replace('/[^0-9]/', '', $phone) ?? '';
    if ($phone !== '' && (strlen($phoneDigits) < 7 || strlen($phoneDigits) > 15)) {
        $errors['phone'] = 'Please include a reachable phone number, or leave it blank.';
    }
    if ($contactMethod !== 'email' && $phoneDigits === '') {
        $errors['phone'] = 'Add a number so we can reach you by ' . ($contactMethod === 'whatsapp' ? 'WhatsApp' : 'phone') . '.';
    }

    $projectType = strtolower(trim((string) ($input['project_type'] ?? '')));
    if (!in_array($projectType, ALLOWED_PROJECT_TYPES, true)) {
        $errors['project_type'] = 'Choose a project type.';
    }

    $location = trim((string) ($input['location'] ?? ''));
    if (mb_strlen($location) < 2) {
        $errors['location'] = 'Please tell us where the project is.';
    } elseif (mb_strlen($location) > 160) {
        $errors['location'] = 'Please use 160 characters or fewer.';
    }

    $area = trim((string) ($input['area'] ?? ''));
    if (mb_strlen($area) > 60) {
        $errors['area'] = 'Please use 60 characters or fewer.';
    }

    $brief = trim((string) ($input['brief'] ?? ''));
    if (mb_strlen($brief) < 20) {
        $errors['brief'] = 'A short brief of at least 20 characters helps us respond usefully.';
    } elseif (mb_strlen($brief) > 2000) {
        $errors['brief'] = 'Please keep the brief under 2,000 characters.';
    }

    $rawServices = $input['services'] ?? $input['services[]'] ?? [];
    if (is_string($rawServices)) {
        $rawServices = [$rawServices];
    }
    if (!is_array($rawServices)) {
        $rawServices = [];
    }
    $services = [];
    foreach ($rawServices as $slug) {
        if (!is_string($slug)) {
            continue;
        }
        $slug = strtolower(trim($slug));
        if (in_array($slug, ALLOWED_SERVICE_SLUGS, true) && !in_array($slug, $services, true)) {
            $services[] = $slug;
        }
    }

    $budget = trim((string) ($input['budget_range'] ?? ''));
    if (!in_array($budget, ALLOWED_BUDGET_RANGES, true)) {
        $budget = '';
    }

    $startWindow = trim((string) ($input['start_window'] ?? ''));
    if (!in_array($startWindow, ALLOWED_START_WINDOWS, true)) {
        $startWindow = '';
    }

    $callbackTime = trim((string) ($input['callback_time'] ?? ''));
    if (!in_array($callbackTime, ALLOWED_CALLBACK_TIMES, true)) {
        $callbackTime = '';
    }

    $consentRaw = $input['consent'] ?? '';
    $consent = in_array($consentRaw, ['1', 'true', true, 1, 'on', 'yes'], true);
    if (!$consent) {
        $errors['consent'] = 'Please confirm you agree to the privacy terms.';
    }

    $sourcePage = trim((string) ($input['source_page'] ?? ''));
    if ($sourcePage !== '' && !preg_match('#^/[a-z0-9\-/]*$#', $sourcePage)) {
        $sourcePage = '';
    }
    if (mb_strlen($sourcePage) > 160) {
        $sourcePage = '';
    }

    $source = ($input['source'] ?? '') === 'chatbot' ? 'chatbot' : 'form';

    $honeypot = trim((string) ($input['website'] ?? ''));
    $formStarted = (int) ($input['form_started'] ?? 0);
    $elapsedMs = $formStarted > 0 ? (int) (microtime(true) * 1000) - $formStarted : -1;

    if ($honeypot !== '') {
        $errors['_bot'] = 'blocked';
    }
    // A real person takes at least three seconds to fill this form.
    if ($formStarted > 0 && $elapsedMs >= 0 && $elapsedMs < 3000) {
        $errors['_bot'] = 'blocked';
    }

    return [
        'errors' => $errors,
        'data' => [
            'name' => mb_substr($name, 0, 120),
            'email' => mb_strtolower(mb_substr($email, 0, 255)),
            'contact_method' => $contactMethod,
            'phone' => $phone === '' ? null : mb_substr($phone, 0, 40),
            'project_type' => $projectType,
            'location' => mb_substr($location, 0, 160),
            'area' => $area === '' ? null : mb_substr($area, 0, 60),
            'services' => $services,
            'brief' => mb_substr($brief, 0, 2000),
            'budget_range' => $budget === '' ? null : $budget,
            'start_window' => $startWindow === '' ? null : $startWindow,
            'callback_time' => $callbackTime === '' ? null : $callbackTime,
            'source_page' => $sourcePage === '' ? null : $sourcePage,
            'source' => $source,
        ],
    ];
}

/** Escapes a value for HTML output. Used by the admin views and emails. */
function e(?string $value): string
{
    return htmlspecialchars($value ?? '', ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
}

<?php
declare(strict_types=1);

/**
 * Email delivery via SMTP using the vendored PHPMailer.
 *
 * Two messages are sent for every accepted enquiry: a notification to the studio
 * and an acknowledgement to the client. Neither contains a tracking pixel.
 * Delivery failures never lose an enquiry: the row is stored with
 * email_status = 'failed' and retried by cron/retry-emails.php.
 */

require_once ARCHGRID_PRIVATE . '/vendor/phpmailer/phpmailer/src/Exception.php';
require_once ARCHGRID_PRIVATE . '/vendor/phpmailer/phpmailer/src/PHPMailer.php';
require_once ARCHGRID_PRIVATE . '/vendor/phpmailer/phpmailer/src/SMTP.php';

use PHPMailer\PHPMailer\PHPMailer;
use PHPMailer\PHPMailer\SMTP;
use PHPMailer\PHPMailer\Exception as MailException;

function mailer(): PHPMailer
{
    $mail = new PHPMailer(true);
    $mail->isSMTP();
    $mail->Host = (string) env('SMTP_HOST', 'smtp.hostinger.com');
    $mail->Port = (int) env('SMTP_PORT', '465');
    $mail->SMTPAuth = true;
    $mail->Username = env_required('SMTP_USER');
    $mail->Password = env_required('SMTP_PASS');
    $mail->SMTPSecure = ((string) env('SMTP_ENCRYPTION', 'ssl')) === 'tls'
        ? PHPMailer::ENCRYPTION_STARTTLS
        : PHPMailer::ENCRYPTION_SMTPS;
    $mail->SMTPAutoTLS = true;
    $mail->SMTPDebug = SMTP::DEBUG_OFF;
    $mail->CharSet = PHPMailer::CHARSET_UTF8;
    $mail->Encoding = PHPMailer::ENCODING_QUOTED_PRINTABLE;
    $mail->Timeout = 20;
    $mail->XMailer = 'ARCHGRID STUDIO';
    $mail->setFrom(
        (string) env('MAIL_FROM', (string) env('SMTP_USER')),
        (string) env('MAIL_FROM_NAME', 'ARCHGRID STUDIO')
    );
    return $mail;
}

/**
 * @param array<string, mixed> $enquiry
 */
function send_company_notification(array $enquiry): void
{
    $to = (string) env('MAIL_TO_COMPANY', (string) env('SMTP_USER'));
    $mail = mailer();
    $mail->addAddress($to);
    // Reply goes straight back to the enquirer.
    $mail->addReplyTo((string) $enquiry['email'], (string) $enquiry['name']);
    $mail->Subject = sprintf('[Enquiry %s] %s — %s', (string) $enquiry['public_ref'], (string) $enquiry['name'], (string) $enquiry['project_type']);

    $services = is_array($enquiry['services'] ?? null) && $enquiry['services'] !== []
        ? implode(', ', array_map('strval', $enquiry['services']))
        : 'Not specified';

    $rows = [
        'Reference' => (string) $enquiry['public_ref'],
        'Received' => (string) $enquiry['created_at'],
        'Name' => (string) $enquiry['name'],
        'Preferred contact' => (string) $enquiry['contact_method'],
        'Email' => (string) $enquiry['email'],
        'Phone / WhatsApp' => (string) ($enquiry['phone'] ?? '—'),
        'Project type' => (string) $enquiry['project_type'],
        'Location' => (string) $enquiry['location'],
        'Approximate area' => (string) ($enquiry['area'] ?? '—'),
        'Services' => (string) $services,
        'Budget range' => (string) ($enquiry['budget_range'] ?? '—'),
        'Start window' => (string) ($enquiry['start_window'] ?? '—'),
        'Preferred callback' => (string) ($enquiry['callback_time'] ?? '—'),
        'Source' => (string) ($enquiry['source'] ?? 'form'),
        'Source page' => (string) ($enquiry['source_page'] ?? '—'),
    ];

    $text = "New enquiry\n\n";
    $html = '<h2 style="font-family:Georgia,serif">New enquiry</h2><table cellpadding="6" style="font-family:Arial,sans-serif;font-size:14px;border-collapse:collapse">';
    foreach ($rows as $label => $value) {
        $text .= $label . ': ' . $value . "\n";
        $html .= '<tr><td style="border-bottom:1px solid #ddd;color:#666">' . e($label) . '</td><td style="border-bottom:1px solid #ddd"><strong>' . e($value) . '</strong></td></tr>';
    }
    $text .= "\nBrief:\n" . (string) $enquiry['brief'] . "\n";
    $html .= '</table><h3 style="font-family:Georgia,serif">Brief</h3><p style="white-space:pre-wrap;font-family:Arial,sans-serif;font-size:14px">' . e((string) $enquiry['brief']) . '</p>';
    $html .= '<p style="color:#888;font-size:12px;font-family:Arial,sans-serif">Stored securely. Manage this enquiry in the admin panel.</p>';

    $mail->isHTML(true);
    $mail->Body = $html;
    $mail->AltBody = $text;
    $mail->send();
}

/**
 * @param array<string, mixed> $enquiry
 */
function send_client_acknowledgement(array $enquiry): void
{
    $mail = mailer();
    $mail->addAddress((string) $enquiry['email'], (string) $enquiry['name']);
    $mail->Subject = sprintf('We have received your enquiry — %s', (string) $enquiry['public_ref']);

    $name = (string) $enquiry['name'];
    $ref = (string) $enquiry['public_ref'];

    $text = "Dear {$name},\n\n"
        . "Thank you for contacting ARCHGRID STUDIO. Your enquiry has reached the studio and your reference is {$ref}.\n\n"
        . "We will reply using the contact method you chose ({$enquiry['contact_method']}). If you need to add anything, reply to this email quoting the reference.\n\n"
        . "Your brief, as received:\n" . (string) $enquiry['brief'] . "\n\n"
        . "What happens next:\n"
        . "1. We review the location and scope against current availability.\n"
        . "2. If the project fits, we propose a first conversation and then a site visit.\n"
        . "3. You receive an itemised quotation after the survey.\n\n"
        . "Your details are stored securely and used only to respond to this enquiry. You can ask for access, correction or erasure at any time using the contact form on our website.\n\n"
        . "ARCHGRID STUDIO\nDesigning Spaces. Creating Experiences.\n";

    $html = '<div style="font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.6;color:#1a1a1a;max-width:600px">'
        . '<p>Dear ' . e($name) . ',</p>'
        . '<p>Thank you for contacting <strong>ARCHGRID STUDIO</strong>. Your enquiry has reached the studio and your reference is <strong>' . e($ref) . '</strong>.</p>'
        . '<p>We will reply using the contact method you chose (' . e((string) $enquiry['contact_method']) . '). If you need to add anything, reply to this email quoting the reference.</p>'
        . '<p style="background:#f6f1e7;padding:16px;border-left:3px solid #b98e3e"><strong>Your brief, as received</strong><br><span style="white-space:pre-wrap">' . e((string) $enquiry['brief']) . '</span></p>'
        . '<p><strong>What happens next</strong><br>1. We review the location and scope against current availability.<br>2. If the project fits, we propose a first conversation and then a site visit.<br>3. You receive an itemised quotation after the survey.</p>'
        . '<p style="font-size:13px;color:#555">Your details are stored securely and used only to respond to this enquiry. You can ask for access, correction or erasure at any time using the contact form on our website.</p>'
        . '<p style="margin-top:28px;font-family:Georgia,serif;font-size:18px;color:#0b0b0c">ARCHGRID STUDIO<br><span style="font-size:13px;color:#8c6a2b;letter-spacing:1px">DESIGNING SPACES. CREATING EXPERIENCES.</span></p>'
        . '</div>';

    $mail->isHTML(true);
    $mail->Body = $html;
    $mail->AltBody = $text;
    $mail->send();
}

/**
 * Sends both messages, updating the enquiry's email status.
 * Returns true when both were accepted by the SMTP server.
 *
 * @param array<string, mixed> $enquiry
 */
function dispatch_enquiry_emails(array $enquiry): bool
{
    $pdo = db();
    $id = (int) $enquiry['id'];

    try {
        send_company_notification($enquiry);
        send_client_acknowledgement($enquiry);

        $stmt = $pdo->prepare(
            "UPDATE enquiries SET email_status = 'sent', email_sent_at = NOW(), email_last_error = NULL,
             email_attempts = email_attempts + 1 WHERE id = :id"
        );
        $stmt->execute([':id' => $id]);
        return true;
    } catch (MailException | Throwable $e) {
        $message = mb_substr($e->getMessage(), 0, 500);
        error_log('[archgrid] mail failed for enquiry ' . $id . ': ' . $message);
        $stmt = $pdo->prepare(
            "UPDATE enquiries SET email_status = 'failed', email_last_error = :err,
             email_attempts = email_attempts + 1 WHERE id = :id"
        );
        $stmt->execute([':err' => $message, ':id' => $id]);
        return false;
    }
}

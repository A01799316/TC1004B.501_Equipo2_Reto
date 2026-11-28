<?php
/**
 * Plantilla HTML del correo de alerta. Variables: $n (AlertNotification) y $h (función que escapa HTML).
 * Diseño para clientes de correo: tablas, estilos en línea y sin imágenes externas (la marca "V" es texto).
 * Colores de la identidad Vitalia: #0E7490 (primario), #1E293B (texto), #64748B (secundario), #F5F8FA (fondo).
 *
 * @var \Vitalia\Notifier\Message\AlertNotification $n
 * @var callable $h
 */
$font = "Arial,'Segoe UI',Helvetica,sans-serif";
$label = 'font-family:' . $font . ';font-size:12px;line-height:16px;color:#64748B;font-weight:bold;padding:12px 0 2px 0;';
$value = 'font-family:' . $font . ';font-size:15px;line-height:22px;color:#1E293B;padding:0 0 4px 0;';
?>
<!doctype html>
<html lang="es">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="color-scheme" content="light">
  <title><?= $h($n->subject()) ?></title>
</head>
<body style="margin:0;padding:0;background:#F5F8FA;">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;color:#F5F8FA;">
    Alerta registrada para <?= $h($n->patientName) ?>: <?= $h($n->alertType) ?>. Verifique su estado.
  </div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F5F8FA;">
    <tr>
      <td align="center" style="padding:24px 12px;">
        <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:100%;max-width:600px;background:#FFFFFF;border:1px solid #E2E8F0;border-radius:12px;">

          <!-- Cabecera -->
          <tr>
            <td style="background:#0E7490;border-radius:12px 12px 0 0;padding:18px 24px;">
              <table role="presentation" cellpadding="0" cellspacing="0">
                <tr>
                  <td width="36" height="36" align="center" style="width:36px;height:36px;background:#FFFFFF;border-radius:9px;color:#0E7490;font-family:<?= $font ?>;font-size:22px;font-weight:bold;line-height:36px;">V</td>
                  <td style="padding-left:12px;font-family:<?= $font ?>;color:#FFFFFF;">
                    <div style="font-size:18px;font-weight:bold;line-height:22px;">Vitalia</div>
                    <div style="font-size:13px;line-height:18px;color:#D6EEF5;">Aviso de alerta</div>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <tr>
            <td style="padding:24px 24px 8px 24px;font-family:<?= $font ?>;color:#1E293B;">

              <?php if ($n->isTest): ?>
              <div style="background:#FEF3C7;border:1px solid #F6D98B;border-radius:8px;padding:10px 14px;margin:0 0 18px 0;font-size:13px;line-height:19px;color:#92400E;">
                <strong>Mensaje de prueba.</strong> <?= $h($n->testNote ?: 'Datos ficticios: no corresponde a una alerta real.') ?>
              </div>
              <?php endif; ?>

              <h1 style="margin:0 0 8px 0;font-size:22px;line-height:28px;color:#1E293B;">Alerta registrada</h1>
              <p style="margin:0 0 20px 0;font-size:15px;line-height:23px;color:#1E293B;">
                <?php if ($n->caregiverName !== ''): ?>Hola <?= $h($n->caregiverName) ?>, el<?php else: ?>El<?php endif; ?>
                sistema registró una alerta para <strong><?= $h($n->patientName) ?></strong>.
              </p>

              <!-- Detalle de la alerta -->
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F8FAFC;border:1px solid #E2E8F0;border-left:4px solid #B91C1C;border-radius:8px;">
                <tr>
                  <td style="padding:6px 18px 12px 18px;">
                    <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                      <tr><td style="<?= $label ?>">Adulto mayor</td></tr>
                      <tr><td style="<?= $value ?>font-weight:bold;"><?= $h($n->patientName) ?></td></tr>

                      <tr><td style="<?= $label ?>">Tipo de alerta</td></tr>
                      <tr><td style="<?= $value ?>font-weight:bold;color:#B91C1C;"><?= $h($n->alertType) ?></td></tr>

                      <tr><td style="<?= $label ?>">Sensor</td></tr>
                      <tr><td style="<?= $value ?>"><?= $h($n->sensorLabel) ?></td></tr>

                      <tr><td style="<?= $label ?>">Medición registrada</td></tr>
                      <tr>
                        <td style="<?= $value ?>">
                          <?php if ($n->measurementLines): ?>
                            <?php foreach ($n->measurementLines as $line): ?>
                              <?= $h($line[0]) ?>: <strong><?= $h($line[1]) ?></strong><br>
                            <?php endforeach; ?>
                            <?php if ($n->measurementWhen): ?><span style="font-size:13px;color:#64748B;">Medición del <?= $h($n->measurementWhen) ?></span><?php endif; ?>
                          <?php else: ?>
                            <span style="color:#64748B;">No hay una medición asociada disponible.</span>
                          <?php endif; ?>
                        </td>
                      </tr>

                      <tr><td style="<?= $label ?>">Fecha y hora de la alerta</td></tr>
                      <tr><td style="<?= $value ?>"><?= $h($n->when) ?></td></tr>

                      <?php if ($n->description !== ''): ?>
                      <tr><td style="<?= $label ?>">Descripción</td></tr>
                      <tr><td style="<?= $value ?>"><?= nl2br($h($n->description)) ?></td></tr>
                      <?php endif; ?>
                    </table>
                  </td>
                </tr>
              </table>

              <!-- Recomendación -->
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:18px;background:#E3F2F7;border-radius:8px;">
                <tr>
                  <td style="padding:14px 18px;font-family:<?= $font ?>;font-size:15px;line-height:23px;color:#0B4F63;">
                    <strong>Recomendación:</strong> verifique el estado de <?= $h($n->patientName) ?> lo antes posible
                    (comuníquese con la persona o acuda a verla). Si hay una emergencia, llame a los servicios de emergencia.
                  </td>
                </tr>
              </table>

              <?php if ($n->dashboardUrl): ?>
              <table role="presentation" cellpadding="0" cellspacing="0" style="margin-top:20px;">
                <tr>
                  <td style="background:#0E7490;border-radius:8px;">
                    <a href="<?= $h($n->dashboardUrl) ?>" style="display:inline-block;padding:12px 22px;font-family:<?= $font ?>;font-size:15px;font-weight:bold;color:#FFFFFF;text-decoration:none;">Abrir Vitalia</a>
                  </td>
                </tr>
              </table>
              <?php endif; ?>
            </td>
          </tr>

          <!-- Pie -->
          <tr>
            <td style="padding:20px 24px 24px 24px;font-family:<?= $font ?>;font-size:12px;line-height:18px;color:#64748B;">
              Aviso automático de Vitalia, un prototipo educativo. Las mediciones son orientativas y no constituyen un diagnóstico médico.
              Usted recibe este mensaje porque está registrado como cuidador de <?= $h($n->patientName) ?><?= $n->relationship !== '' ? ' (' . $h($n->relationship) . ')' : '' ?>.
              Por privacidad, este aviso solo incluye los datos necesarios para actuar.
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>

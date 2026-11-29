#!/usr/bin/env python3
"""FEEL/FINE: lägger till portugisiska (brasiliansk) och italienska.

Allt som behövs ligger inbyggt i den här filen. Förutsätter att de nio
språken redan är installerade. Kan köras flera gånger utan dubbletter.

Användning:
    python3 install_pt_it.py ~/feelfine
"""
import os, re, shutil, sys

PT_DART = r"""  'pt': {
    "login_title": "Entrar",
    "create_title": "Criar conta",
    "your_email": "Seu e-mail",
    "password_label": "Senha (mín. 6 caracteres)",
    "btn_login": "Entrar",
    "btn_create": "Criar conta",
    "have_account": "Já tem uma conta? Entrar",
    "new_user": "Novo por aqui? Criar conta",
    "forgot": "Esqueceu a senha?",
    "err_invalid_input": "Informe um e-mail válido e uma senha com pelo menos 6 caracteres.",
    "err_invalid_email": "O e-mail parece estar incorreto.",
    "err_wrong_cred": "E-mail ou senha incorretos.",
    "err_in_use": "Já existe uma conta com esse e-mail. Entre nela.",
    "err_weak": "A senha é muito fraca. Use pelo menos 6 caracteres.",
    "err_network": "Sem conexão com a internet.",
    "err_too_many": "Muitas tentativas. Aguarde um momento e tente novamente.",
    "err_generic": "Falha ao entrar ({code}).",
    "err_something": "Algo deu errado: {e}",
    "reset_enter_email": "Digite primeiro o seu e-mail.",
    "reset_sent": "Se o e-mail tiver uma conta, enviamos uma mensagem para redefinir a senha. Verifique também a caixa de spam.",
    "language": "Idioma",
    "startup_error": "Erro ao iniciar",
    "db_error": "Erro no banco de dados",
    "im_ok": "Estou bem",
    "checked_in": "Você já fez o check-in hoje!",
    "check_in_before": "Faça o check-in antes de {time}",
    "no_recipient": "Nenhum destinatário escolhido ainda (veja Configurações)",
    "warnings_go_to": "Os avisos vão para:",
    "warnings_note": "Os avisos só são enviados a quem já aprovou.",
    "logout": "Sair",
    "st_confirmed": "aprovado",
    "st_pending": "aguardando resposta",
    "st_declined": "recusou",
    "st_unsubscribed": "cancelou o recebimento",
    "st_new": "pedido ainda não enviado",
    "settings_title": "Configurações",
    "check_in_by": "Fazer o check-in até:",
    "num_recipients": "Número de destinatários a avisar:",
    "recipient_n": "E-mail do destinatário {n}",
    "save": "Salvar",
    "err_email_bad": "O e-mail {e} parece estar incorreto.",
    "save_failed": "Não foi possível salvar: {e}",
    "req_sent_1": "Pedido enviado a 1 destinatário.",
    "req_sent_n": "Pedido enviado a {n} destinatários.",
    "req_failed_n": "Não foi possível enviar a {n}. Toque em Salvar novamente.",
    "declined_1": "1 destinatário recusou receber avisos.",
    "declined_n": "{n} destinatários recusaram receber avisos.",
    "req_err_generic": "Não foi possível enviar o pedido aos destinatários.",
    "req_err": "Não foi possível enviar o pedido: {e}",
    "throttle": "Aguarde meio minuto antes de enviar novos pedidos.",
    "delete_btn": "Excluir minha conta",
    "delete_title": "Excluir conta?",
    "delete_text": "Sua conta e todos os seus dados serão excluídos permanentemente. Isso não pode ser desfeito e nenhum e-mail de aviso será mais enviado. Digite sua senha para confirmar.",
    "password": "Senha",
    "cancel": "Cancelar",
    "delete": "Excluir",
    "wrong_password": "Senha incorreta. A conta não foi excluída.",
    "delete_failed_code": "Não foi possível excluir a conta ({code}).",
    "delete_failed": "Não foi possível excluir a conta: {e}",
  },
"""

PT_JS = r"""  pt: {
    reqSubject: (s) => `${APP}: você quer receber avisos sobre ${s}?`,
    reqBody: (s, yes, no) =>
      `Olá!\n\n` +
      `${s} informou o seu e-mail no aplicativo ${APP}. Se ${s} não fizer o check-in no aplicativo antes de um horário escolhido, o aplicativo pode enviar um e-mail de aviso para você, para que você possa entrar em contato e ver se está tudo bem.\n\n` +
      `Você quer receber esses avisos?\n\n` +
      `Sim, eu aprovo:\n${yes}\n\n` +
      `Não, obrigado:\n${no}\n\n` +
      `Os links são válidos por 7 dias. Se você não reconhece esta mensagem, pode ignorá-la. Você não receberá nenhum aviso.\n\n— ${APP}`,
    warnSubject: `${APP}: nenhum check-in hoje`,
    warnBody: (hh, mm, stop) =>
      `Olá!\n\n` +
      `A pessoa que informou o seu e-mail no aplicativo ${APP} não fez o check-in até as ${hh}:${mm} de hoje.\n\n` +
      `Talvez seja bom entrar em contato para ver se está tudo bem.\n\n` +
      `Não quer receber mais avisos? Use este link:\n${stop}\n\n— ${APP}`,
    reminderBody: (hh, mm) => `Não se esqueça de fazer o check-in antes das ${hh}:${mm}.`,
    confirm: {
      title: "Você quer receber avisos?",
      body: `Você foi indicado como destinatário de e-mails de aviso no aplicativo ${APP}. Você só receberá um e-mail se a pessoa não fizer o check-in a tempo.`,
      button: "Sim, eu aprovo",
      done: "Obrigado! Agora você pode receber e-mails de aviso.",
    },
    decline: {
      title: "Recusar avisos",
      body: `Você não receberá nenhum e-mail de aviso do ${APP} para este endereço.`,
      button: "Não, obrigado, não enviar avisos",
      done: "Pronto. Você não receberá avisos.",
    },
    stop: {
      title: "Parar de receber avisos",
      body: `Você deixará de receber e-mails de aviso do ${APP} para este endereço.`,
      button: "Parar de enviar avisos",
      done: "Pronto. Você não receberá mais avisos.",
    },
    invalidTitle: "Link inválido",
    invalidBody: "O link é inválido.",
    expiredTitle: "O link expirou",
    expiredBody: "Peça a quem enviou que adicione o seu e-mail novamente.",
    goneTitle: "O link não é mais válido",
    goneBody: "A conta não existe mais.",
    changedTitle: "O link não é mais válido",
    changedBody: "O destinatário foi alterado desde que o e-mail foi enviado.",
    close: "Você pode fechar esta página.",
  },
"""

PRIVACY_PT = r"""<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light">
<title>Política de privacidade do FEEL/FINE</title>
</head>
<body style="font-family:sans-serif;max-width:720px;margin:0 auto;padding:32px 16px;line-height:1.6;background:#ffffff;color:#111111">
<p>Idioma: <a href="privacy.html">English</a> | <a href="privacy-fr.html">Français</a> | <a href="privacy-es.html">Español</a> | <a href="privacy-de.html">Deutsch</a> | <a href="privacy-pl.html">Polski</a> | <a href="privacy-sv.html">Svenska</a> | <a href="privacy-da.html">Dansk</a> | <a href="privacy-no.html">Norsk</a> | <a href="privacy-fi.html">Suomi</a> | <b>Português</b></p>
<h1>Política de privacidade do FEEL/FINE</h1>
<p>Última atualização: 23 de novembro de 2026</p>
<h2 id="controller">Controlador dos dados</h2>
<p>O controlador dos dados é [NAME]. Você pode falar comigo em staffan@albinsson.frl.</p>
<h2 id="what">O que o aplicativo faz</h2>
<p>O FEEL/FINE é um aplicativo em que você faz um check-in toda manhã antes de um horário que você escolhe. Se você não fizer o check-in a tempo, um e-mail de aviso é enviado às pessoas que você escolheu (até três) e que aprovaram receber avisos. O aplicativo também pode enviar uma notificação de lembrete ao seu telefone antes do horário limite.</p>
<h2 id="data">Quais dados são armazenados</h2>
<ul><li><b>Sua conta:</b> seu e-mail e sua senha. A senha é tratada pelo Firebase Authentication e eu não consigo lê-la.</li><li><b>Suas configurações:</b> o horário do seu check-in, os e-mails dos seus destinatários e o idioma escolhido.</li><li><b>Seu uso:</b> a data e a hora do seu último check-in, o seu fuso horário (a diferença em relação ao UTC) e as datas do último lembrete e do último aviso.</li><li><b>Respostas dos destinatários:</b> para cada destinatário, se aprovou, recusou ou cancelou o recebimento.</li><li><b>Notificações:</b> um identificador técnico do seu telefone (um “token”), necessário para enviar lembretes.</li><li><b>Registros técnicos:</b> registros do servidor que podem conter dados técnicos, inclusive quando ocorrem erros.</li></ul>
<p>O aplicativo não contém publicidade, não usa ferramentas de análise e não vende nenhum dado.</p>
<h2 id="recipients">Dados dos destinatários</h2>
<p>Quando um usuário informa o seu e-mail como destinatário, você recebe uma mensagem em que escolhe aprovar ou recusar. Você não recebe nenhum aviso antes de aprovar. Todo e-mail de aviso contém um link para você deixar de receber avisos. Se você recusar ou cancelar, fica registrado que você não quer avisos, para que não lhe perguntem novamente. Você também pode me escrever para que o seu endereço seja removido.</p>
<h2 id="basis">Finalidade e base legal</h2>
<p>Os dados são necessários para o funcionamento do serviço: fazer o seu login, salvar as suas configurações e enviar lembretes e avisos. Para você, como usuário, a base legal é a execução do contrato de uso do aplicativo. Para os destinatários, a base legal é o consentimento, que é dado ao aprovar e pode ser retirado a qualquer momento.</p>
<h2 id="processors">Quem trata os dados</h2>
<ul><li><b>Google (Firebase):</b> login (Firebase Authentication), banco de dados (Cloud Firestore), funções de servidor (Cloud Functions) e notificações (Firebase Cloud Messaging). O Google atua como operador de dados. O banco de dados está localizado em [REGION] e as funções de servidor são executadas em europe-west1 (Bélgica). Alguns serviços do Google, como as notificações, podem tratar dados fora da UE/EEE; nesse caso o Google se baseia em garantias contratuais, como as cláusulas contratuais padrão.</li><li><b>Provedor de e-mail:</b> os e-mails de aviso e os pedidos são enviados por um servidor de e-mail da Mijndomein. O e-mail do destinatário e o conteúdo da mensagem passam por esse servidor.</li></ul>
<h2 id="retention">Por quanto tempo os dados são mantidos</h2>
<p>Seus dados são mantidos enquanto você tiver a conta. Quando você exclui a conta no aplicativo, a sua conta, as configurações, os destinatários e as respostas dos destinatários são removidos. Os registros técnicos no Google são mantidos por tempo limitado, conforme as rotinas do próprio Google.</p>
<h2 id="rights">Seus direitos</h2>
<p>Você tem o direito de solicitar acesso aos seus dados, de pedir a correção ou a exclusão de dados incorretos, de restringir o tratamento ou se opor a ele e de receber seus dados em um formato comum. Você também pode apresentar uma reclamação a uma autoridade de proteção de dados, por exemplo a sueca (IMY), a autoridade nacional brasileira (ANPD) ou a do seu país. Escreva para staffan@albinsson.frl e responderei assim que possível.</p>
<h2 id="delete">Excluir sua conta e seus dados</h2>
<p><b>No aplicativo:</b> abra Configurações, escolha “Excluir minha conta” e confirme com a sua senha. A conta e todos os dados são então removidos.</p>
<p><b>Sem o aplicativo:</b> escreva para staffan@albinsson.frl a partir do e-mail com o qual você faz login e informe que deseja excluir a sua conta no FEEL/FINE. A conta será excluída e você receberá uma confirmação. Se você é destinatário e quer que o seu endereço seja removido, escreva a partir do seu endereço e eu o removerei.</p>
<h2 id="children">Crianças</h2>
<p>O aplicativo não se destina a menores de 16 anos.</p>
<h2 id="changes">Alterações</h2>
<p>Se esta política mudar, esta página será atualizada e a data no topo será alterada.</p>
</body>
</html>
"""

IT_DART = r"""  'it': {
    "login_title": "Accedi",
    "create_title": "Crea account",
    "your_email": "La tua email",
    "password_label": "Password (min. 6 caratteri)",
    "btn_login": "Accedi",
    "btn_create": "Crea account",
    "have_account": "Hai già un account? Accedi",
    "new_user": "Nuovo utente? Crea un account",
    "forgot": "Password dimenticata?",
    "err_invalid_input": "Inserisci un'email valida e una password di almeno 6 caratteri.",
    "err_invalid_email": "L'email non sembra corretta.",
    "err_wrong_cred": "Email o password errata.",
    "err_in_use": "Esiste già un account con questa email. Accedi.",
    "err_weak": "La password è troppo debole. Usa almeno 6 caratteri.",
    "err_network": "Nessuna connessione a internet.",
    "err_too_many": "Troppi tentativi. Attendi un momento e riprova.",
    "err_generic": "Accesso non riuscito ({code}).",
    "err_something": "Qualcosa è andato storto: {e}",
    "reset_enter_email": "Inserisci prima la tua email.",
    "reset_sent": "Se esiste un account con questa email, ti abbiamo inviato un messaggio per reimpostare la password. Controlla anche lo spam.",
    "language": "Lingua",
    "startup_error": "Errore di avvio",
    "db_error": "Errore del database",
    "im_ok": "Sto bene",
    "checked_in": "Hai già fatto il check-in oggi!",
    "check_in_before": "Fai il check-in entro le {time}",
    "no_recipient": "Nessun destinatario scelto (vedi Impostazioni)",
    "warnings_go_to": "Gli avvisi vanno a:",
    "warnings_note": "Gli avvisi vengono inviati solo a chi ha dato l'approvazione.",
    "logout": "Esci",
    "st_confirmed": "approvato",
    "st_pending": "in attesa di risposta",
    "st_declined": "ha rifiutato",
    "st_unsubscribed": "ha annullato l'iscrizione",
    "st_new": "richiesta non ancora inviata",
    "settings_title": "Impostazioni",
    "check_in_by": "Fai il check-in entro:",
    "num_recipients": "Numero di destinatari da avvisare:",
    "recipient_n": "Email del destinatario {n}",
    "save": "Salva",
    "err_email_bad": "L'email {e} non sembra corretta.",
    "save_failed": "Impossibile salvare: {e}",
    "req_sent_1": "Richiesta inviata a 1 destinatario.",
    "req_sent_n": "Richiesta inviata a {n} destinatari.",
    "req_failed_n": "Impossibile inviare a {n}. Tocca di nuovo Salva.",
    "declined_1": "1 destinatario ha rifiutato gli avvisi.",
    "declined_n": "{n} destinatari hanno rifiutato gli avvisi.",
    "req_err_generic": "Impossibile inviare la richiesta ai destinatari.",
    "req_err": "Impossibile inviare la richiesta: {e}",
    "throttle": "Attendi mezzo minuto prima di inviare nuove richieste.",
    "delete_btn": "Elimina il mio account",
    "delete_title": "Eliminare l'account?",
    "delete_text": "Il tuo account e tutti i tuoi dati verranno eliminati in modo permanente. Non si può annullare e non verrà più inviata alcuna email di avviso. Inserisci la password per confermare.",
    "password": "Password",
    "cancel": "Annulla",
    "delete": "Elimina",
    "wrong_password": "Password errata. L'account non è stato eliminato.",
    "delete_failed_code": "Impossibile eliminare l'account ({code}).",
    "delete_failed": "Impossibile eliminare l'account: {e}",
  },
"""

IT_JS = r"""  it: {
    reqSubject: (s) => `${APP}: vuoi ricevere avvisi su ${s}?`,
    reqBody: (s, yes, no) =>
      `Ciao!\n\n` +
      `${s} ha indicato il tuo indirizzo email nell'app ${APP}. Se ${s} non fa il check-in nell'app entro un orario scelto, l'app può inviarti un'email di avviso, così potrai metterti in contatto e verificare che vada tutto bene.\n\n` +
      `Vuoi ricevere questi avvisi?\n\n` +
      `Sì, approvo:\n${yes}\n\n` +
      `No, grazie:\n${no}\n\n` +
      `I link sono validi per 7 giorni. Se non riconosci questo messaggio, puoi ignorarlo. Non riceverai alcun avviso.\n\n— ${APP}`,
    warnSubject: `${APP}: nessun check-in oggi`,
    warnBody: (hh, mm, stop) =>
      `Ciao!\n\n` +
      `La persona che ha indicato il tuo indirizzo email nell'app ${APP} non ha fatto il check-in entro le ${hh}:${mm} di oggi.\n\n` +
      `Forse è il caso di contattarla per verificare che vada tutto bene.\n\n` +
      `Non vuoi ricevere altri avvisi? Usa questo link:\n${stop}\n\n— ${APP}`,
    reminderBody: (hh, mm) => `Non dimenticare di fare il check-in entro le ${hh}:${mm}.`,
    confirm: {
      title: "Vuoi ricevere avvisi?",
      body: `Sei stato indicato come destinatario delle email di avviso nell'app ${APP}. Riceverai un'email solo se la persona non fa il check-in in tempo.`,
      button: "Sì, approvo",
      done: "Grazie! Ora puoi ricevere email di avviso.",
    },
    decline: {
      title: "Rifiuta gli avvisi",
      body: `Non riceverai alcuna email di avviso da ${APP} per questo indirizzo.`,
      button: "No, grazie, non inviare avvisi",
      done: "Fatto. Non riceverai avvisi.",
    },
    stop: {
      title: "Smetti di ricevere avvisi",
      body: `Smetterai di ricevere email di avviso da ${APP} per questo indirizzo.`,
      button: "Smetti di inviare avvisi",
      done: "Fatto. Non riceverai più avvisi.",
    },
    invalidTitle: "Link non valido",
    invalidBody: "Il link non è valido.",
    expiredTitle: "Il link è scaduto",
    expiredBody: "Chiedi a chi ti ha indicato di aggiungere di nuovo il tuo indirizzo.",
    goneTitle: "Il link non è più valido",
    goneBody: "L'account non esiste più.",
    changedTitle: "Il link non è più valido",
    changedBody: "Il destinatario è cambiato dopo l'invio dell'email.",
    close: "Puoi chiudere questa pagina.",
  },
"""

PRIVACY_IT = r"""<!doctype html>
<html lang="it">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light">
<title>Informativa sulla privacy di FEEL/FINE</title>
</head>
<body style="font-family:sans-serif;max-width:720px;margin:0 auto;padding:32px 16px;line-height:1.6;background:#ffffff;color:#111111">
<p>Lingua: <a href="privacy.html">English</a> | <a href="privacy-fr.html">Français</a> | <a href="privacy-es.html">Español</a> | <a href="privacy-de.html">Deutsch</a> | <a href="privacy-pl.html">Polski</a> | <a href="privacy-sv.html">Svenska</a> | <a href="privacy-da.html">Dansk</a> | <a href="privacy-no.html">Norsk</a> | <a href="privacy-fi.html">Suomi</a> | <a href="privacy-pt.html">Português</a> | <b>Italiano</b></p>
<h1>Informativa sulla privacy di FEEL/FINE</h1>
<p>Ultimo aggiornamento: 23 novembre 2026</p>
<h2 id="controller">Titolare del trattamento</h2>
<p>Il titolare del trattamento è [NAME]. Puoi contattarmi all'indirizzo staffan@albinsson.frl.</p>
<h2 id="what">Cosa fa l'app</h2>
<p>FEEL/FINE è un'app in cui fai il check-in ogni mattina entro un orario che scegli tu. Se non lo fai in tempo, viene inviata un'email di avviso alle persone che hai scelto (fino a tre) e che hanno approvato di ricevere gli avvisi. L'app può anche inviare al telefono una notifica di promemoria prima della scadenza.</p>
<h2 id="data">Quali dati vengono conservati</h2>
<ul><li><b>Il tuo account:</b> il tuo indirizzo email e la tua password. La password è gestita da Firebase Authentication e io non posso leggerla.</li><li><b>Le tue impostazioni:</b> l'orario del check-in, gli indirizzi email dei tuoi destinatari e la lingua scelta.</li><li><b>Il tuo utilizzo:</b> data e ora dell'ultimo check-in, il tuo fuso orario (la differenza rispetto a UTC) e le date dell'ultimo promemoria e dell'ultimo avviso.</li><li><b>Risposte dei destinatari:</b> per ogni destinatario, se ha approvato, rifiutato o annullato l'iscrizione.</li><li><b>Notifiche:</b> un identificativo tecnico del tuo telefono (un cosiddetto «token»), necessario per inviare i promemoria.</li><li><b>Log tecnici:</b> log del server che possono contenere dettagli tecnici, anche quando si verificano errori.</li></ul>
<p>L'app non contiene pubblicità, non usa strumenti di analisi e non vende alcun dato.</p>
<h2 id="recipients">Dati dei destinatari</h2>
<p>Quando un utente inserisce il tuo indirizzo email come destinatario, ricevi un messaggio in cui scegli se approvare o rifiutare. Non ricevi alcun avviso prima di aver approvato. Ogni email di avviso contiene un link per smettere di riceverli. Se rifiuti o annulli l'iscrizione, viene conservata la registrazione che non vuoi ricevere avvisi, così non ti verrà chiesto di nuovo. Puoi anche scrivermi per far rimuovere il tuo indirizzo.</p>
<h2 id="basis">Finalità e base giuridica</h2>
<p>I dati sono necessari per il funzionamento del servizio: farti accedere, salvare le tue impostazioni e inviare promemoria e avvisi. Per te come utente, la base giuridica è l'esecuzione del contratto di utilizzo dell'app. Per i destinatari, la base giuridica è il consenso, che viene dato approvando e può essere revocato in qualsiasi momento.</p>
<h2 id="processors">Chi tratta i dati</h2>
<ul><li><b>Google (Firebase):</b> accesso (Firebase Authentication), database (Cloud Firestore), funzioni del server (Cloud Functions) e notifiche (Firebase Cloud Messaging). Google è responsabile del trattamento. Il database si trova in [REGION] e le funzioni del server vengono eseguite in europe-west1 (Belgio). Alcuni servizi di Google, come le notifiche, possono trattare dati al di fuori dell'UE/SEE; in tal caso Google si basa su garanzie contrattuali come le clausole contrattuali standard.</li><li><b>Fornitore di posta elettronica:</b> le email di avviso e le richieste vengono inviate tramite un server di posta di Mijndomein. L'indirizzo email del destinatario e il contenuto del messaggio transitano su quel server.</li></ul>
<h2 id="retention">Per quanto tempo vengono conservati i dati</h2>
<p>I tuoi dati vengono conservati finché hai l'account. Quando elimini l'account nell'app, vengono rimossi l'account, le impostazioni, i destinatari e le risposte dei destinatari. I log tecnici presso Google vengono conservati per un periodo limitato secondo le procedure di Google.</p>
<h2 id="rights">I tuoi diritti</h2>
<p>Hai il diritto di chiedere l'accesso ai tuoi dati, la rettifica o la cancellazione di dati errati, la limitazione del trattamento o di opporti ad esso, e di ricevere i tuoi dati in un formato comune. Puoi anche presentare un reclamo a un'autorità per la protezione dei dati, ad esempio quella svedese (IMY), il Garante per la protezione dei dati personali italiano o quella del tuo paese. Scrivimi a staffan@albinsson.frl e risponderò il prima possibile.</p>
<h2 id="delete">Elimina il tuo account e i tuoi dati</h2>
<p><b>Nell'app:</b> apri Impostazioni, scegli «Elimina il mio account» e conferma con la tua password. L'account e tutti i dati vengono rimossi.</p>
<p><b>Senza l'app:</b> scrivi a staffan@albinsson.frl dall'indirizzo con cui accedi e indica che vuoi eliminare il tuo account FEEL/FINE. L'account verrà eliminato e riceverai una conferma. Se sei un destinatario e vuoi che il tuo indirizzo venga rimosso, scrivi dal tuo indirizzo e lo rimuoverò.</p>
<h2 id="children">Minori</h2>
<p>L'app non è destinata a minori di 16 anni.</p>
<h2 id="changes">Modifiche</h2>
<p>Se questa informativa cambia, questa pagina viene aggiornata e cambia la data in alto.</p>
</body>
</html>
"""

CODES = ["pt", "it"]
NAMES = {"pt": "Português", "it": "Italiano"}
DART = {"pt": PT_DART, "it": IT_DART}
JS = {"pt": PT_JS, "it": IT_JS}
PRIV = {"pt": PRIVACY_PT, "it": PRIVACY_IT}
ALL_LINKS = [("en", "English", "privacy.html"), ("fr", "Français", "privacy-fr.html"),
             ("es", "Español", "privacy-es.html"), ("de", "Deutsch", "privacy-de.html"),
             ("pl", "Polski", "privacy-pl.html"), ("sv", "Svenska", "privacy-sv.html"),
             ("da", "Dansk", "privacy-da.html"), ("no", "Norsk", "privacy-no.html"),
             ("fi", "Suomi", "privacy-fi.html"), ("pt", "Português", "privacy-pt.html"),
             ("it", "Italiano", "privacy-it.html")]

if len(sys.argv) < 2:
    print("Användning: python3 install_pt_it.py ~/feelfine")
    sys.exit(1)
proj = os.path.abspath(os.path.expanduser(sys.argv[1]))

def fail(msg):
    print("AVBRUTET: " + msg)
    print("Inget har ändrats.")
    sys.exit(1)

main_dart = os.path.join(proj, "lib", "main.dart")
extra_dart = os.path.join(proj, "lib", "strings_extra.dart")
index_js = os.path.join(proj, "functions", "index.js")
extra_js = os.path.join(proj, "functions", "texts_extra.js")
pub = os.path.join(proj, "public")
for f in (main_dart, extra_dart, index_js, extra_js, os.path.join(pub, "privacy.html")):
    if not os.path.isfile(f):
        fail("hittar inte " + f + " (är de nio språken installerade?)")
if "name: feelfine" not in open(os.path.join(proj, "pubspec.yaml"), encoding="utf-8").read():
    fail("mappen är inte FEEL/FINE-projektet")

rd = lambda p: open(p, encoding="utf-8").read()
dart, xdart, js, xjs = rd(main_dart), rd(extra_dart), rd(index_js), rd(extra_js)
nd, nx, nj, nxj = dart, xdart, js, xjs

m = re.search(r"const supportedLangs = \[([^\]]*)\];", nd)
if not m:
    fail("main.dart: hittar inte supportedLangs")
m2 = re.search(r"const LANGS = \[([^\]]*)\];", nj)
if not m2:
    fail("index.js: hittar inte LANGS")
if "  'fi': 'Suomi',\n" not in nd:
    fail("main.dart: hittar inte raden 'fi': 'Suomi' i langNames")

for c in CODES:
    # main.dart
    if "'%s'" % c not in nd.split("const supportedLangs")[1].split(";")[0]:
        nd = re.sub(r"(const supportedLangs = \[[^\]]*)\];", lambda mm: mm.group(1) + ", '%s'];" % c, nd, count=1)
    if "  '%s': '%s'," % (c, NAMES[c]) not in nd:
        anchor = "  'fi': 'Suomi',\n"
        if c == "it" and "  'pt': 'Português',\n" in nd:
            anchor = "  'pt': 'Português',\n"
        nd = nd.replace(anchor, anchor + "  '%s': '%s',\n" % (c, NAMES[c]), 1)
    # strings_extra.dart
    if "'%s': {" % c not in nx:
        i = nx.rstrip().rfind("};")
        if i < 0:
            fail("strings_extra.dart: hittar inte slutet")
        nx = nx[:i] + DART[c] + nx[i:]
    # index.js
    if '"%s"' % c not in re.search(r"const LANGS = \[([^\]]*)\];", nj).group(1):
        nj = re.sub(r"(const LANGS = \[[^\]]*)\];", lambda mm: mm.group(1) + ', "%s"];' % c, nj, count=1)
    # texts_extra.js
    if not re.search(r"^  %s: \{" % c, nxj, re.M):
        i = nxj.rstrip().rfind("};")
        if i < 0:
            fail("texts_extra.js: hittar inte slutet")
        nxj = nxj[:i] + JS[c] + nxj[i:]

en = rd(os.path.join(pub, "privacy.html"))
a = re.search(r"data controller is (.+?)\. You can reach", en)
b = re.search(r"database is located in (.+?), and the server", en)
name = a.group(1) if a else "[NAME]"
region = b.group(1) if b else "[REGION]"

for path, old, new in ((main_dart, dart, nd), (extra_dart, xdart, nx),
                       (index_js, js, nj), (extra_js, xjs, nxj)):
    if old != new:
        shutil.copyfile(path, path + ".bak-ptit")
        open(path, "w", encoding="utf-8").write(new)
        print("uppdaterade", path)
    else:
        print("oförändrad (redan klar):", path)

for c in CODES:
    page = PRIV[c].replace("[NAME]", name).replace("[REGION]", region)
    label = re.search(r"<p>([^:<]+): ", page).group(1)
    bar = " | ".join("<b>%s</b>" % n if k == c else '<a href="%s">%s</a>' % (h, n) for k, n, h in ALL_LINKS)
    page = re.sub(r"<p>[^:<]+: .*?</p>", lambda mm: "<p>%s: %s</p>" % (label, bar), page, count=1, flags=re.S)
    open(os.path.join(pub, "privacy-%s.html" % c), "w", encoding="utf-8").write(page)
    print("skrev public/privacy-%s.html" % c)
    if "[NAME]" in page or "[REGION]" in page:
        print("OBS: platshållare kvar i privacy-%s.html" % c)

for f in sorted(os.listdir(pub)):
    if not f.endswith(".html") or f in ("privacy-pt.html", "privacy-it.html"):
        continue
    t = rd(os.path.join(pub, f))
    n = t
    for c in CODES:
        href = "privacy-%s.html" % c
        if href in n:
            continue
        link = '<a href="%s">%s</a>' % (href, NAMES[c])
        n = n.replace("</p>", " | " + link + "</p>", 1)
    if n != t:
        open(os.path.join(pub, f), "w", encoding="utf-8").write(n)
        print("uppdaterade språklistan i", f)
print("Klart.")

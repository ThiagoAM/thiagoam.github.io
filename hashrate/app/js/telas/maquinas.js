/* Máquinas: cadastro manual com potência e ganho, conta de luz pela tarifa e lucro. A leitura automática de pools é do app. */
import { app } from '../estado.js';
import { armazem, salvarMaquina, removerMaquina, definirTarifa, desfazer } from '../armazem.js';
import { luzDia, lucroDia, frota, kwhDia } from '../contas.js';
import { dinheiro, num, tom, ganho, lerNumero, daBase, paraBase, simbolo, moedaVigente } from '../formato.js';
import { esc, abrirFolha, fecharFolha, aviso, $ } from '../ui.js';
import { din, manchete, titulo } from '../componentes.js';

export function maquinas(raiz) {
  const resumo = () => {
    const d = armazem.dados, f = frota(d.maquinas, d.tarifa);
    $('#resumo', raiz).innerHTML = `<div><span class="rotulo">Lucro por dia</span><div class="soma big" style="font-size:min(84px,20vw)">${f.lucro == null ? '<span class="soft" style="font-size:.5em">informe o ganho</span>' : `<span class="${tom(f.lucro)}">${manchete(f.lucro)}</span>`}</div>
        <p class="delta">${f.lucro == null ? '<span class="soft">Sem o ganho por dia de nenhuma máquina ligada, só dá para mostrar a luz.</span>' : `<span class="soft">cerca de</span> <span class="${tom(f.lucro)}"><span class="money">${esc(ganho(f.lucro * 30))}</span></span> <span class="soft">por mês</span>`}</p></div>
        <dl class="facts"><div><dt>Ligadas</dt><dd>${f.ligadas} de ${f.todas}</dd></div><div><dt>Ganho por dia</dt><dd>${f.ligadas - f.semGanho ? din(f.ganho) : '—'}</dd></div><div><dt>Luz por dia</dt><dd>${din(f.luz)}</dd></div>${f.semGanho ? `<div><dt>Sem ganho informado</dt><dd>${f.semGanho}</dd></div>` : ''}${f.emPerda ? `<div><dt>Gastando mais que ganham</dt><dd class="down">${f.emPerda}</dd></div>` : ''}</dl>`;
  };
  const render = () => {
    const d = armazem.dados, f = frota(d.maquinas, d.tarifa);
    if (!d.maquinas.length) {
      raiz.innerHTML = `<section class="vazio-grande"><h1 class="big">Suas máquinas, na conta certa.</h1>
        <p class="lead">Cadastre a potência e o quanto cada máquina rende por dia. O Hashrate soma a conta de luz e mostra o lucro.</p>
        <div class="acoes"><button type="button" class="slab" id="nova">Adicionar máquina<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg></button></div>
        <p class="nota">Aqui o cadastro é manual. A leitura automática de pools, Hive OS e Clore.ai fica no app. A versão web não pede chave nem endereço de pool.</p></section>`;
      $('#nova', raiz).onclick = () => formulario();
      return;
    }
    raiz.innerHTML = `${titulo('Máquinas')}
      <div class="resumo-luz" id="resumo"></div>
      <div class="bloco"><h2>Tarifa de luz</h2><label class="sr" for="tarifa">Tarifa de luz em reais por quilowatt-hora</label><input id="tarifa" type="range" min="0.1" max="1.8" step="0.01" value="${d.tarifa}" aria-valuetext="R$ ${num(d.tarifa, 2)} por kWh"><p class="delta" id="t-txt"></p></div>
      <div class="bloco"><h2>Máquinas</h2><div id="lista"></div><div class="acoes"><button type="button" class="slab" id="nova">Adicionar máquina<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg></button></div>
      <p class="fonte">A leitura automática de pools, Hive OS e Clore.ai é do app. Aqui você informa o ganho por dia à mão.</p></div>`;
    $('#nova', raiz).onclick = () => formulario();
    const t = $('#tarifa', raiz), txt = $('#t-txt', raiz);
    const mostra = () => { txt.textContent = `R$ ${num(+t.value, 2)} por kWh`; t.setAttribute('aria-valuetext', txt.textContent); };
    t.addEventListener('input', () => { mostra(); definirTarifa(+t.value); });
    mostra();
    resumo();
    lista();
  };
  /** A lista refaz quando a tarifa muda, sem perder o foco da régua. */
  const lista = () => {
    const d = armazem.dados;
    $('#lista', raiz).innerHTML = d.maquinas.map(m => {
      const luz = luzDia(m.watts, d.tarifa, m.horas), lucro = lucroDia(m, d.tarifa);
      const perda = lucro != null && lucro < 0;
      return `<div class="maquina${!m.ligada ? ' parada' : ''}${perda ? ' perda' : ''}"><div><h3>${esc(m.nome)}</h3><span class="sub">${esc(m.modelo || 'sem modelo')}, ${esc(num(m.watts, 0))} W, ${esc(num(m.horas, m.horas % 1 ? 1 : 0))} h por dia. Luz: ${esc(dinheiro(luz))} por dia (${esc(num(kwhDia(m.watts, m.horas), 1))} kWh)</span></div>
        <div class="res">${!m.ligada ? 'parada' : lucro == null ? '<span class="soft">sem ganho informado</span>' : `<span class="${tom(lucro)}"><span class="money">${esc(ganho(lucro))}</span></span><small>lucro por dia</small>`}</div>
        <div class="ferr"><button type="button" data-ed="${esc(m.id)}">Editar</button><button type="button" data-lig="${esc(m.id)}">${m.ligada ? 'Marcar como parada' : 'Marcar como ligada'}</button><button type="button" data-ap="${esc(m.id)}">Apagar</button></div></div>`;
    }).join('');
    const f = frota(d.maquinas, d.tarifa);
    return f;
  };
  raiz.addEventListener('click', e => {
    const b = e.target.closest('[data-ed],[data-lig],[data-ap]');
    if (!b) return;
    const d = armazem.dados;
    if (b.dataset.ed) formulario(d.maquinas.find(m => m.id === b.dataset.ed));
    else if (b.dataset.lig) { const m = d.maquinas.find(x => x.id === b.dataset.lig); salvarMaquina({ id: m.id, ligada: !m.ligada }); }
    else if (b.dataset.ap) { const m = d.maquinas.find(x => x.id === b.dataset.ap); removerMaquina(m.id); aviso(`${m.nome} removida`, () => desfazer()); }
  });

  function formulario(m = null) {
    const sugestoes = (app.edicao?.maquinas || []).filter(x => x.tipo === 'ASIC' || x.tipo === 'GPU');
    const ganhoMostrado = m?.ganhoDia != null ? String(+daBase(m.ganhoDia).toFixed(2)).replace('.', ',') : '';
    const d = abrirFolha(m ? 'Editar máquina' : 'Nova máquina', `<form id="f-maq" novalidate>
      <label class="rotulo-campo" for="m-nome">Nome</label><input id="m-nome" maxlength="60" autocomplete="off" value="${esc(m?.nome ?? '')}" placeholder="Galpão 1">
      <label class="rotulo-campo" for="m-modelo">Modelo (opcional)</label><input id="m-modelo" maxlength="80" autocomplete="off" list="m-sugestoes" value="${esc(m?.modelo ?? '')}" placeholder="Antminer S21 XP"><datalist id="m-sugestoes">${sugestoes.map(s => `<option value="${esc(s.nome)}"></option>`).join('')}</datalist>
      <div class="par"><div><label class="rotulo-campo" for="m-watts">Potência (W)</label><input id="m-watts" inputmode="decimal" autocomplete="off" value="${m ? esc(String(m.watts).replace('.', ',')) : ''}"></div>
      <div><label class="rotulo-campo" for="m-horas">Horas por dia</label><input id="m-horas" inputmode="decimal" autocomplete="off" value="${esc(String(m?.horas ?? 24).replace('.', ','))}"></div></div>
      <label class="rotulo-campo" for="m-ganho">Ganho por dia, em ${moedaVigente() === 'USD' ? 'dólares' : 'reais'} (opcional)</label><input id="m-ganho" inputmode="decimal" autocomplete="off" value="${ganhoMostrado}" placeholder="${simbolo()} 0,00">
      <p class="dica">Sem o ganho, a máquina entra só na conta de luz. O ganho é o que você recebe por dia, não uma estimativa do app.</p>
      <p class="erro" id="m-erro" role="alert"></p><button type="submit" class="slab">${m ? 'Salvar' : 'Adicionar'}</button></form>`, { classe: 'folha-maquina' });
    $('#m-modelo', d).addEventListener('change', e => { const s = sugestoes.find(x => x.nome.toLowerCase() === e.target.value.trim().toLowerCase()); if (s) { if (!$('#m-watts', d).value) $('#m-watts', d).value = String(s.watts).replace('.', ','); if (!$('#m-nome', d).value) $('#m-nome', d).value = s.nome; } });
    $('#f-maq', d).addEventListener('submit', e => {
      e.preventDefault();
      const erro = $('#m-erro', d), nome = $('#m-nome', d).value.trim(), watts = lerNumero($('#m-watts', d).value), horas = lerNumero($('#m-horas', d).value || '24'), g = $('#m-ganho', d).value.trim();
      const ganhoDia = g ? paraBase(lerNumero(g)) : null;
      if (!nome) { erro.textContent = 'Dê um nome à máquina.'; $('#m-nome', d).focus(); return; }
      if (!(watts > 0 && watts <= 1e6)) { erro.textContent = 'Digite a potência em watts, como 3645.'; $('#m-watts', d).focus(); return; }
      if (!(horas > 0 && horas <= 24)) { erro.textContent = 'As horas por dia vão de 1 a 24.'; $('#m-horas', d).focus(); return; }
      if (g && !(ganhoDia >= 0)) { erro.textContent = 'O ganho por dia precisa ser um número, como 78,50.'; $('#m-ganho', d).focus(); return; }
      salvarMaquina({ ...(m ? { id: m.id } : {}), nome, modelo: $('#m-modelo', d).value.trim(), watts, horas, ganhoDia });
      fecharFolha();
      aviso(m ? 'Máquina salva' : `${nome} adicionada`, m ? null : () => desfazer());
    });
  }
  render();
  return {
    atualizar(ev) {
      if (ev === 'dados') { const y = raiz.parentElement?.scrollTop, foco = document.activeElement?.id; const emTarifa = document.activeElement?.id === 'tarifa'; if (emTarifa) { lista(); resumo(); return; } render(); if (y) raiz.parentElement.scrollTop = y; }
      else if (ev === 'moeda' || ev === 'oculto') render();
    }
  };
}

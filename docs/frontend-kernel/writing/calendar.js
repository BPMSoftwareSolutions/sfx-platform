  const calendar = binding.calendar, calendarRead = read, wasConstant = constant;
  const foldedNumbers = new Map(), valuesByName = new Map(), operations = new WeakMap();
  // Fold finite numeric initializers in declaration order. A later binding,
  // an effect or a shadowed built-in must never become a constant.
  const ownDate = syntax.body.some(item => {
    const d = item.declaration ?? item;
    return d.id?.name === 'Date' || d.declarations?.some(p => p.id.name === 'Date') ||
      d.specifiers?.some(p => p.local?.name === 'Date');
  });
  function numericValue(x) {
    if (x?.type === 'Literal' && Number.isFinite(x.value)) return x.value;
    if (x?.type === 'Identifier') return valuesByName.get(x.name);
    if (x?.type === 'CallExpression' && !ownDate && dotted(x.callee) === 'Date.UTC' &&
        x.arguments.length >= 2 && x.arguments.length <= 7 && x.arguments.every(a => a.type === 'Literal' && Number.isFinite(a.value)))
      return Date.UTC(...x.arguments.map(a => a.value));
    if (x?.type !== 'BinaryExpression') return;
    const a = numericValue(x.left), b = numericValue(x.right);
    if (!Number.isFinite(a) || !Number.isFinite(b)) return;
    switch (x.operator) {
      case '+': return a + b;
      case '-': return a - b;
      case '*': return a * b;
      case '/': return a / b;
      case '%': return a % b;
    }
  }
  for (const item of syntax.body) {
    const d = item.declaration ?? item;
    if (d.type !== 'VariableDeclaration' || d.kind !== 'const') continue;
    for (const { id, init } of d.declarations) {
      if (!id.name) continue;
      const v = numericValue(init);
      if (!Number.isFinite(v) || Object.is(v, -0)) continue;
      valuesByName.set(id.name, v);
      if (init.type !== 'Literal') foldedNumbers.set(init, v);
    }
  }
  constant = x => foldedNumbers.has(x) || wasConstant(x);

  const nullGuarded = new WeakSet();
  function calendarInspect(x, inspect) {
    if (x.type === 'LogicalExpression' && x.operator === '||' && x.left.operator === '==' &&
        x.left.left?.type === 'Identifier' && x.left.right?.value === null &&
        x.right.type === 'CallExpression' && dotted(x.right.callee) === 'Number.isNaN' &&
        x.right.arguments[0]?.name === x.left.left.name) nullGuarded.add(x.right);
    if (x.type === 'ObjectExpression' && x.properties.some(p => p.computed) &&
        x.properties.every(p => p.type === 'SpreadElement' || p.kind === 'init' && !p.method &&
          (p.computed || keyOf(p.key) !== '__proto__'))) {
      operations.set(x, 'fields');
      for (const p of x.properties) {
        if (p.computed) inspect(p.key);
        inspect(p.argument ?? p.value);
      }
      return true;
    }
    if (x.type !== 'CallExpression' || x.arguments.some(a => a.type === 'SpreadElement')) return false;
    const receiver = x.callee.object, method = methodOf(x), name = dotted(x.callee);
    const args = x.arguments, [arg, option] = args;
    if (['toISOString','getUTCDay'].includes(method) && !args.length && !ownDate &&
        receiver.type === 'NewExpression' && receiver.callee.name === 'Date' && receiver.arguments.length === 1) {
      const utc = receiver.arguments[0];
      if (utc.type !== 'CallExpression' || dotted(utc.callee) !== 'Date.UTC' ||
          utc.arguments.length !== 3 || utc.arguments.some(a => a.type === 'SpreadElement')) return false;
      operations.set(x, method);
      utc.arguments.forEach(inspect);
    } else if (method === 'map' && args.length === 1 && arg.name === 'Number') {
      operations.set(x, 'numbers');
      inspect(receiver);
    } else if (name === 'Array.from' && args.length === 2 && arg.type === 'ObjectExpression' &&
        arg.properties.length === 1 && arg.properties[0].key?.name === 'length' && !arg.properties[0].computed &&
        Number.isSafeInteger(arg.properties[0].value.value) && arg.properties[0].value.value >= 0 &&
        arg.properties[0].value.value <= calendar.limit && fn(option) && option.params.length === 2 &&
        option.params.every(p => p.type === 'Identifier') && !option.async && !option.generator) {
      let pure = true;
      visit(option.body, n => {
        if (fn(n) && n.params.some(p => p.name === option.params[0].name)) return false;
        if (n.type === 'Identifier' && n.name === option.params[0].name || n.type === 'AssignmentExpression' ||
            n.type === 'UpdateExpression' || n.type === 'ThrowStatement') pure = false;
      });
      if (!pure) return false;
      operations.set(x, 'list');
      inspect(option.body);
    } else if ((['Math.abs','Math.floor'].includes(name) || nullGuarded.has(x)) && args.length === 1) {
      operations.set(x, name);
      inspect(arg);
    } else if (method === 'padStart' && args.length === 2 && Number.isInteger(arg.value) &&
        arg.value >= 0 && arg.value <= calendar.limit && typeof option.value === 'string' && option.value.length === 1 ||
        method === 'toFixed' && args.length === 1 && Number.isInteger(arg.value) && arg.value >= 0 && arg.value <= calendar.digits) {
      operations.set(x, method);
      inspect(receiver);
    } else if (method === 'exec' && args.length === 1 && receiver.regex?.flags === '') {
      const source = receiver.regex.pattern;
      // Escaped full stops are literals. The older scanner excludes them
      // together with the code-unit wildcard. Keep the other restrictions.
      const raw = source.replace(/\\.|\[[^\]]+\]/g, '');
      if (!source.startsWith('^') || !source.endsWith('$') || /\\[1-9]|[^\x20-\x7e]|\(\?(?!:)/.test(source) ||
          raw.includes('.') || /\\(?![dDsSwWnrtfv.+?*^$(){}|[\]\\/])/.test(source)) return false;
      matched.set(x, {source, groups:raw.match(/\((?!\?:)/g)?.length ?? 0});
      inspect(arg);
    } else if (method === 'replace' && args.length === 2 && arg.regex?.flags === 'g' &&
        /^\\[DdSsWw]$/.test(arg.regex.pattern) && option.value === '') {
      textCalls.set(x, { pattern:arg.regex.pattern, all:true });
      inspect(receiver);
    } else return false;
    return true;
  }
  const binaryNumber = (op, left, right) => ({ op, left, right });
  const greater = (a,b) => binaryNumber('greater-than',a,b);
  const minus = (a,b) => binaryNumber('fraction-subtract',a,b);
  const plus = (a,b) => binaryNumber('fraction-add',a,b);
  const times = (a,b) => binaryNumber('fraction-multiply',a,b);
  const quotient = (a,b) => binaryNumber('divide',a,b);
  const remainder = (a,b) => binaryNumber('modulo',a,b);
  const joined = (...items) => ({ op:'join', value:array(items) });
  function bindNumber(value, build) {
    const name = fresh('n');
    return { op:'let', bindings:{ [name]:value }, value:build(path('',name)) };
  }
  const roundedNumber = x => ({op:'to-number',value:{op:calendar.fixed,value:x,digits:0}});
  const floorNumber = x => bindNumber(x, v => bindNumber(roundedNumber(v), n => choose(greater(n,v), minus(n,1), n)));
  const padded = (v, prefix) => bindNumber(text(v), str => {
    const n = {op:'length',value:str};
    return choose(greater(prefix.length,n),joined({op:'slice',value:prefix,from:n},str),str);
  });

  // March starts each leap-year cycle. Shift by whole 400-year periods so
  // integer division also rounds down for dates before the Unix epoch.
  function utcCalendar() {
    const bindings = {};
    const save = (name,value) => {
      bindings[name] = value;
      return path('',name);
    };
    const y = path('year'), m = path('month'), d = path('day');
    const year = choose(and(greater(y,-1),greater(100,y)),plus(y,1900),y);
    const months = save('months',plus(times(plus(year,400000),12),minus(m,2)));
    const marchYear = save('my',quotient(months,12));
    const dayNumber = month => quotient(plus(times(month,153),2),5);
    const start = v => plus(minus(plus(times(365,v),quotient(v,4)),quotient(v,100)),quotient(v,400));
    const days = save('days',plus(start(marchYear),plus(dayNumber(remainder(months,12)),minus(d,1))));
    const era = save('era',quotient(days,146097)), within = save('within',remainder(days,146097));
    const yoe = save('yoe',quotient(minus(plus(minus(within,quotient(within,1460)),quotient(within,36524)),
      quotient(within,146096)),365));
    const doy = save('doy',minus(within,start(yoe)));
    const index = save('index',quotient(plus(times(doy,5),2),153));
    const next = greater(index,9);
    const actualYear = save('year',minus(plus(times(era,400),plus(yoe,choose(next,1,0))),400000));
    const actualMonth = plus(index,choose(next,-9,3)), actualDay = plus(minus(doy,dayNumber(index)),1);
    const yearText = choose(greater(0,actualYear),joined('-',padded(minus(0,actualYear),'000000')),
      choose(greater(actualYear,9999),joined('+',padded(actualYear,'000000')),padded(actualYear,'0000')));
    const offset = save('offset',minus(days,146097000+719468));
    const iso = joined(yearText,'-',padded(actualMonth,'00'),'-',padded(actualDay,'00'),'T00:00:00.000Z');
    return { op:'let', bindings, value:object({ iso, weekday:remainder(plus(days,4-719468%7+7),7),
      valid:and(greater(100000001,offset),greater(offset,-100000001)) }) };
  }
  read = function calendarExpression(s,x) {
    if (foldedNumbers.has(x)) {
      mark(s,x,rule,'constant:number');
      return scalar(foldedNumbers.get(x));
    }
    if (x?.type === 'Identifier' && !lookup(s.env,x.name) && Number.isFinite(imports.get(x.name)?.number)) {
      const target = imports.get(x.name);
      mark(s,x,rule,'constant:'+target.source);
      return scalar(target.number);
    }
    // SEJ modulo requires two integers. For a fractional dividend and a
    // positive integer literal divisor, split off the signed fraction.
    if (x?.type === 'BinaryExpression' && x.operator === '%' && x.right.type === 'Literal' &&
        Number.isSafeInteger(x.right.value) && x.right.value > 0) {
      mark(s,x,rule,'op:fraction-remainder');
      return scalar(bindNumber(expression(s,x.left), v => {
        const negative = greater(0,v);
        return bindNumber(choose(negative,minus(0,v),v), magnitude =>
          bindNumber(floorNumber(magnitude), w =>
            bindNumber(plus(remainder(w,x.right.value),minus(magnitude,w)), result =>
              choose(negative,minus(0,result),result))));
      }));
    }
    const op = operations.get(x);
    if (!op) return calendarRead(s,x);
    mark(s,x,rule,'op:'+op);
    if (op === 'fields') {
      const entries = x.properties.map(p => {
        if (p.type === 'SpreadElement') return expression(s,p.argument);
        if (!p.computed) return object({[keyOf(p.key)]:expression(s,p.value)});
        const key = stringOf(expression(s,p.key)), value = expression(s,p.value);
        return { op:calendar.fields,value:array([object({key,value})]) };
      });
      return scalar(merge(...entries));
    }
    const [arg,option] = x.arguments, receiver = x.callee.object;
    if (op === 'numbers') {
      if (lookup(s.env,'Number')) return scalar(hole(s,x));
      const as = fresh('number');
      return scalar({op:calendar.list,from:expression(s,receiver),as,value:{op:'to-number',value:path('',as)}});
    }
    if (op === 'list') {
      if (lookup(s.env,'Array')) return scalar(hole(s,x));
      const n = arg.properties[0].value.value, as = fresh('entry');
      return scalar({ op:calendar.list, as, from:literal(Array(n).fill(null)),
        value:callback(s,option,[null,path('',as+'Index')]) });
    }
    if (op === 'getUTCDay' || op === 'toISOString') {
      if (lookup(s.env,'Date')) return scalar(hole(s,x));
      const [year,month,day] = receiver.arguments[0].arguments.map(a => expression(s,a));
      const target = calendar.calendar;
      if (!localDefinitions.has(target)) localDefinitions.set(target,{ id:target,expression:utcCalendar() });
      const result = {op:'call',target,value:object({year,month,day})};
      return scalar(bindNumber(result, value => choose(member(value,'valid'), member(value,op === 'getUTCDay' ? 'weekday' : 'iso'),
        {op:'refuse',code:'INVALID_TIME_VALUE'})));
    }
    if (op === 'toFixed') return scalar({ op:calendar.fixed, value:expression(s,receiver), digits:arg.value });
    if (op === 'padStart') return scalar(padded(expression(s,receiver),option.value.repeat(arg.value)));
    if (lookup(s.env,op.split('.')[0])) return scalar(hole(s,x));
    const n = expression(s,arg);
    if (op === 'Math.floor') return scalar(floorNumber(n));
    if (op === 'Math.abs') return scalar(bindNumber(n,v => choose(greater(0,v),minus(0,v),v)));
    // Only the combined null-or-NaN guard is preserved at a JSON port.
    if (op === 'Number.isNaN' && nullGuarded.has(x)) return scalar(false);
    return scalar(hole(s,x));
  };

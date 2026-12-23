export default function ContaLoading() {
  return (
    <div className="mx-auto w-full max-w-[80rem] px-2.5 pb-10 sm:px-5 lg:px-8" aria-busy="true" aria-label="Carregando sua conta">
      <div className="lg:grid lg:grid-cols-[15rem_minmax(0,1fr)] lg:items-start lg:gap-6">
        <div className="conta-nav flex gap-2 lg:flex-col">
          <div className="conta-skeleton h-11 w-24 lg:w-full" />
          <div className="conta-skeleton h-11 w-28 lg:w-full" />
          <div className="conta-skeleton h-11 w-28 lg:w-full" />
          <div className="conta-skeleton h-11 w-24 lg:w-full" />
        </div>
        <div className="mt-3 space-y-5 lg:mt-0">
          <div className="px-1.5 pb-2 pt-1 sm:px-0">
            <div className="conta-skeleton h-9 w-52" />
            <div className="conta-skeleton mt-2 h-5 w-72 max-w-full" />
          </div>
          <div className="conta-panel space-y-4 px-4 py-5 sm:px-6 sm:py-6">
            <div className="conta-skeleton h-6 w-40" />
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="conta-skeleton h-20 w-full" />
              <div className="conta-skeleton h-20 w-full" />
              <div className="conta-skeleton h-20 w-full" />
              <div className="conta-skeleton h-20 w-full" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

from rest_framework.response import Response


def paginated(view, queryset, serializer_class):
    """Paginate inside a plain APIView/GenericAPIView action."""
    page = view.paginate_queryset(queryset)
    context = view.get_serializer_context()
    if page is not None:
        return view.get_paginated_response(serializer_class(page, many=True, context=context).data)
    return Response(serializer_class(queryset, many=True, context=context).data)
